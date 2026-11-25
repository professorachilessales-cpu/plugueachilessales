import { NextRequest, NextResponse } from 'next/server';
import os from 'os';

export const dynamic = 'force-dynamic';

interface CandidateIp {
  address: string;
  iface: string;
  score: number;
}

function getLocalServerIps(): string[] {
  const interfaces = os.networkInterfaces();
  const candidates: CandidateIp[] = [];

  for (const [ifaceName, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;

    const lowerName = ifaceName.toLowerCase();
    const isVirtual =
      lowerName.includes('vethernet') ||
      lowerName.includes('vmware') ||
      lowerName.includes('virtualbox') ||
      lowerName.includes('vbox') ||
      lowerName.includes('docker') ||
      lowerName.includes('wsl') ||
      lowerName.includes('hyper-v') ||
      lowerName.includes('tailscale') ||
      lowerName.includes('zerotier') ||
      lowerName.includes('loopback');

    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;

      let score = 0;
      if (!isVirtual) score += 100;

      // Prioriza faixas privadas de rede local (LAN)
      if (addr.address.startsWith('192.168.')) score += 30;
      else if (addr.address.startsWith('10.')) score += 20;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(addr.address)) score += 10;

      // Prioriza interfaces comuns de rede física/Wi-Fi
      if (
        lowerName.includes('wi-fi') ||
        lowerName.includes('wifi') ||
        lowerName.includes('wlan') ||
        lowerName.includes('ethernet') ||
        lowerName.includes('eth') ||
        lowerName.includes('en0')
      ) {
        score += 15;
      }

      candidates.push({ address: addr.address, iface: ifaceName, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const uniqueIps = Array.from(new Set(candidates.map((c) => c.address)));

  return uniqueIps.length > 0 ? uniqueIps : ['127.0.0.1'];
}

export async function GET(req: NextRequest) {
  try {
    const ips = getLocalServerIps();
    const hostHeader = req.headers.get('host') || '';
    const portMatch = hostHeader.match(/:(\d+)$/);
    const port = portMatch ? portMatch[1] : process.env.PORT || '3000';

    return NextResponse.json({
      ip: ips[0],
      ips,
      port,
    });
  } catch {
    return NextResponse.json(
      {
        ip: '127.0.0.1',
        ips: ['127.0.0.1'],
        port: process.env.PORT || '3000',
      },
      { status: 200 }
    );
  }
}
