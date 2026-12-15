# 富む tomu

![Logo do 富む tomu](docs/logo.png)

Controle financeiro pessoal, feito para usar no celular. 富む (*tomu*) é "prosperar, ter em abundância" em japonês.

**Abrir o app:** https://gustavonagatomo.github.io/tomu/

## O que ele faz

- Entradas, gastos, gastos fixos, assinaturas, parcelamentos e investimentos
- Resumo do mês, saldo livre, tetos por categoria e evolução
- Exportar e restaurar backup em arquivo
- Pode ser instalado na tela inicial do celular e foi feito para abrir também sem internet

## Onde ficam os dados

Só no navegador do aparelho em que você usa o app. Nada é enviado para servidor, e este repositório contém apenas o código, sem nenhum lançamento.

- Cada aparelho tem a sua própria lista. Para levar os dados de um para outro, exporte o backup e importe no outro (a importação substitui o que já estiver lá).
- Limpar os dados do navegador apaga os lançamentos. Faça backup com frequência.
- **Não coloque arquivos de backup neste repositório:** ele é público.

## Instalar no celular

- **Android (Chrome):** menu ⋮ > Adicionar à tela inicial
- **iPhone (Safari):** Compartilhar > Adicionar à Tela de Início

## Código

HTML, CSS e JavaScript puros, sem dependências. Ao mudar qualquer arquivo do app, aumente o número em `CACHE` no `sw.js`, para os aparelhos receberem a versão nova.
