# Family Hub

O app da casa: o que fazer hoje, rotinas, compras, finanças, agenda, pets, metas, melhorias e documentos. Roda no
servidor de casa e abre no iPhone e no computador, só dentro do Tailscale.

## Ligar

```bash
cp casa.exemplo.json casa.json   # e ponha os nomes de vocês
./instalar.sh             # compila, cria o serviço e publica em https://<servidor>:7480
./instalar.sh --remover   # desliga; os dados ficam
```

O `casa.json` fica fora do git: `pessoas` são as duas da casa e `terceiro` é opcional, quem mais compra no cartão.

Precisa do Node 22.13 ou mais novo e do Tailscale logado. No iPhone: abrir o endereço no Safari, Compartilhar,
Adicionar à Tela de Início. Na primeira vez o aparelho pergunta quem está usando.

## Como é feito

- `servidor/`: Node sem dependências. `esquema.mjs` tem as tabelas, `servidor.mjs` a API, os arquivos e o tempo real (SSE).
- `src/`: React, Vite, zustand. `lib/banco.ts` fala com o servidor, `stores/` guarda cada área, `pages/` são as telas,
  `ui/` as peças comuns, `lib/hoje.ts` monta o dia e `lib/financas.ts` faz as contas do mês.
- Dados em `~/.local/share/familyhub`: `casa.db`, `arquivos/` (documentos) e `copias/` (uma cópia do banco por dia, as 14
  últimas).
- Backup fora do PC: `servidor/drive.sh --ligar REMOTO:pasta` copia o banco e os documentos para o Google Drive todo dia às
  3h30, pelo rclone. Para voltar de um backup: desligue o serviço, ponha a cópia escolhida em `casa.db` e os documentos em
  `arquivos/`, apague `casa.db-wal` e `casa.db-shm` se existirem, e ligue de novo.

O servidor escuta só em 127.0.0.1. Quem publica é o `tailscale serve`, e o IP do aparelho no tailnet diz de quem ele é.
Não há senha: quem está no tailnet entra.

## Mexer

```bash
npm install
npm run servidor   # a API, na porta 7480 (FH_PORTA e FH_DADOS mudam a porta e a pasta)
npm run dev        # o app, em http://localhost:1420
npm test
```
