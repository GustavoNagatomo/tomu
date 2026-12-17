# 富む tomu

![Logo do 富む tomu](docs/logo.png)

Controle financeiro pessoal, feito para usar no celular. 富む (*tomu*) é "prosperar, ter em abundância" em japonês.

**Abrir o app:** https://gustavonagatomo.github.io/tomu/

## O que ele faz

- Entradas, gastos, gastos fixos, assinaturas, parcelamentos e investimentos
- Resumo do mês, saldo livre e gráficos de evolução
- Visual desenhado à mão, com ícone colorido em cada categoria
- Tetos de gastos por categoria, opcionais e desligados de início (Evolução > Usar tetos)
- Backup em arquivo, com senha (criptografado) ou sem
- Planilha CSV do mês, do ano ou de tudo, para Excel e Google Planilhas
- Senha opcional para abrir o app
- Pode ser instalado na tela inicial do celular e foi feito para abrir também sem internet

## Onde ficam os dados

Só no navegador do aparelho em que você usa o app. Nada é enviado para servidor, e este repositório contém apenas o código, sem nenhum lançamento.

- Cada aparelho tem a sua própria lista. Para levar os dados de um para outro, exporte o backup e importe no outro (a importação substitui o que já estiver lá).
- Limpar os dados do navegador apaga os lançamentos. Faça backup com frequência.
- **Não coloque arquivos de backup nem planilhas neste repositório:** ele é público.

## Senhas

- **Senha do app:** ligue em Evolução > Senha do app. O app pede a senha ao abrir e depois de 2 minutos fora dele. Ela esconde a tela, mas não criptografa o que o navegador guarda: alguém com conhecimento técnico e acesso ao aparelho desbloqueado ainda consegue chegar aos dados.
- **Senha do backup:** criptografa o arquivo (AES-256-GCM, chave derivada por PBKDF2). Sem a senha, ele não abre.
- Nenhuma das duas pode ser recuperada. Quem esquece a senha do app precisa apagar os dados do aparelho e restaurar um backup.
- A planilha CSV sai sem senha.

## Instalar no celular

- **Android (Chrome):** menu ⋮ > Adicionar à tela inicial
- **iPhone (Safari):** Compartilhar > Adicionar à Tela de Início

## Código

HTML, CSS e JavaScript puros, sem dependências. Ao mudar qualquer arquivo do app, aumente o número em `CACHE` no `sw.js`, para os aparelhos receberem a versão nova.

Fonte: [Shantell Sans](https://github.com/arrowtype/shantell-sans), licença SIL OFL 1.1 (`fonts/OFL.txt`), incluída no próprio site.
