import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';

const ROOT_DIR = process.cwd();
const PORT = Number(process.env.PORT) || 3000;
const HOSTNAME = process.env.HOSTNAME || '0.0.0.0';
const IS_PROD = process.argv.includes('--prod');
const FORCE_MIGRATE = process.argv.includes('--migrate');
const OPEN_BROWSER = process.argv.includes('--open');

/**
 * Remove aspas externas e espaços extras de valores de variáveis de ambiente.
 */
function cleanEnvValue(value) {
  if (!value) return '';
  let str = String(value).trim();
  while (
    (str.startsWith('"') && str.endsWith('"')) ||
    (str.startsWith("'") && str.endsWith("'"))
  ) {
    str = str.slice(1, -1).trim();
  }
  return str;
}

/**
 * Carrega variáveis de .env.local e .env sem sobrescrever variáveis já definidas no ambiente.
 */
function loadEnvFiles() {
  const envFiles = ['.env.local', '.env'];
  for (const filename of envFiles) {
    const filePath = path.join(ROOT_DIR, filename);
    if (!fs.existsSync(filePath)) continue;

    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const eqIndex = line.indexOf('=');
      if (eqIndex === -1) continue;

      const key = line.slice(0, eqIndex).trim();
      const val = cleanEnvValue(line.slice(eqIndex + 1));
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

/**
 * Converte a URL libsql:// do Turso para HTTPS compatível com a API HTTP v2 (/v2/pipeline).
 */
function getTursoHttpUrl(dbUrl) {
  let url = cleanEnvValue(dbUrl);
  if (url.startsWith('libsql://')) {
    url = url.replace(/^libsql:\/\//i, 'https://');
  } else if (url.startsWith('wss://')) {
    url = url.replace(/^wss:\/\//i, 'https://');
  } else if (url.startsWith('ws://')) {
    url = url.replace(/^ws:\/\//i, 'http://');
  } else if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}`;
  }
  return url.replace(/\/+$/, '');
}

/**
 * Executa uma lista de instruções SQL no Turso via protocolo HTTP v2 Pipeline.
 */
async function executeTursoPipeline(httpUrl, authToken, statements) {
  const requests = [
    ...statements.map((sql) => ({
      type: 'execute',
      stmt: { sql },
    })),
    { type: 'close' },
  ];

  const response = await fetch(`${httpUrl}/v2/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Falha HTTP ${response.status} ao conectar no Turso: ${body}`);
  }

  const data = await response.json();
  const results = Array.isArray(data.results) ? data.results : [];

  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (res?.type === 'error') {
      const msg = res.error?.message || 'Erro desconhecido no Turso';
      throw new Error(`Erro SQL na instrução ${i + 1}: ${msg}`);
    }
  }

  return results;
}

/**
 * Converte linhas do formato Turso HTTP v2 para objetos JS simples.
 */
function parseTursoRows(executeResult) {
  const result = executeResult?.response?.result;
  if (!result || !Array.isArray(result.cols) || !Array.isArray(result.rows)) {
    return [];
  }
  const cols = result.cols.map((c) => c.name);
  return result.rows.map((row) => {
    const obj = {};
    cols.forEach((col, idx) => {
      obj[col] = row[idx]?.value ?? null;
    });
    return obj;
  });
}

/**
 * Verifica a conexão com o Turso e garante que o schema inicial esteja aplicado.
 */
async function verifyAndPrepareTurso() {
  const dbUrl = cleanEnvValue(process.env.TURSO_DATABASE_URL);
  const authToken = cleanEnvValue(process.env.TURSO_AUTH_TOKEN);

  if (!dbUrl || !authToken) {
    throw new Error(
      'TURSO_DATABASE_URL e TURSO_AUTH_TOKEN são obrigatórios. Configure-os no arquivo .env.local.'
    );
  }

  const httpUrl = getTursoHttpUrl(dbUrl);
  console.log(`[Turso] Verificando conexão com: ${dbUrl}`);

  const results = await executeTursoPipeline(httpUrl, authToken, [
    "SELECT 1 AS connected, datetime('now') AS server_time;",
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;",
  ]);

  const statusRows = parseTursoRows(results[0]);
  const tableRows = parseTursoRows(results[1]);
  const tables = tableRows.map((r) => r.name);

  console.log(
    `[Turso] Conectado com sucesso! Horário do servidor: ${statusRows[0]?.server_time ?? 'OK'}`
  );
  console.log(`[Turso] Tabelas encontradas (${tables.length}): ${tables.join(', ') || 'nenhuma'}`);

  if (tables.length === 0 || FORCE_MIGRATE) {
    const schemaPath = path.join(ROOT_DIR, 'turso-schema.sql');
    if (!fs.existsSync(schemaPath)) {
      throw new Error('Arquivo turso-schema.sql não encontrado para inicializar o banco.');
    }

    console.log('[Turso] Aplicando schema de turso-schema.sql...');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    const statements = schemaSql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));

    await executeTursoPipeline(httpUrl, authToken, statements);
    console.log(`[Turso] Schema aplicado com sucesso (${statements.length} instruções).`);
  }
}

function openLocalUrl(url) {
  const cmd =
    process.platform === 'win32'
      ? `start "" "${url}"`
      : process.platform === 'darwin'
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd);
}

async function main() {
  console.log('======================================================');
  console.log('   PLUGUE - SERVIDOR LOCAL COM BANCO DE DADOS TURSO   ');
  console.log('======================================================');

  loadEnvFiles();
  await verifyAndPrepareTurso();

  console.log(
    `[Next.js] Iniciando servidor local (${IS_PROD ? 'produção' : 'desenvolvimento'})...`
  );

  const { startServer } = await import('./node_modules/next/dist/server/lib/start-server.js');
  await startServer({
    dir: ROOT_DIR,
    isDev: !IS_PROD,
    hostname: HOSTNAME,
    port: PORT,
    allowRetry: false,
  });

  const localUrl = `http://localhost:${PORT}`;
  console.log(`[Servidor] Aplicação disponível em: ${localUrl}`);
  console.log('[Banco] Todos os dados da aplicação estão conectados ao Turso Cloud.');

  if (OPEN_BROWSER) {
    openLocalUrl(localUrl);
  }
}

main().catch((err) => {
  console.error('\n[ERRO FATAL] Não foi possível iniciar o servidor com Turso:');
  console.error(err?.message || err);
  process.exit(1);
});
