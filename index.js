#!/usr/bin/env node
// Sanal Ofis MCP sunucusu (stdio). stdout protokole aittir; günlükler yalnızca stderr'e yazılır.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { hazirla } from './src/depo.js';
import { ofiseYansit } from './src/ajan-durum.js';
import { araclariKaydet } from './src/araclar/index.js';
import { takvimiCalistir } from './src/mesai-takvimi.js';

try {
  hazirla();
  ofiseYansit();
  takvimiCalistir((sonuc) => console.error(`[sanal-ofis] takvim: mesai ${sonuc}.`));

  const server = new McpServer(
    { name: 'sanal-ofis', version: '1.0.0' },
    {
      instructions:
        'Sanal Ofis: mesai, ajan ve görev kayıtlarını yönetir. Push, deploy, e-posta ve dış paylaşımdan önce ' +
        'onay_iste ile yönetici onayı iste; onayı yalnızca yönetici verebilir. Dosya değiştirmeden önce yedek_al kullan.',
    },
  );
  araclariKaydet(server);

  await server.connect(new StdioServerTransport());
  console.error('[sanal-ofis] MCP sunucusu hazır.');
} catch (e) {
  console.error(`[sanal-ofis] başlatılamadı: ${e.message}`);
  process.exit(1);
}
