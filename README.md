# Root acadêmico

Aplicação Angular que registra microfrontends no Single-SPA e usa o SystemJS
para carregá-los a partir de import maps. A configuração é lida em tempo de
execução, antes da inicialização do Angular.

## Executar

Instale as dependências do root, do `mfe-auth` e do `mfe-person` com
`npm install` em cada projeto. Em um terminal para cada MFE, execute:

```powershell
npm run dev
```

Em outro terminal, no root:

```powershell
npm start
```

Abra `http://localhost:4200/auth` ou `http://localhost:4200/pessoas`. O proxy
do servidor de desenvolvimento encaminha `/mfe-auth` para a porta 9001 e
`/mfe-person` para a porta 9002. Os MFEs exibem apenas identificações dos
protótipos; autenticação e cadastro de pessoas não foram implementados.
Após modificar um MFE, reinicie seu `npm run dev` para gerar o bundle
novamente. Após mudar o proxy, reinicie também o servidor do root.

## Ambientes

O root busca `config/app-config.json` em relação ao `<base href>` do
`index.html`. Esse arquivo aponta para o import map do ambiente:

- `public/config/app-config.json`: configuração inicial local.
- `public/config/mfe-importmaps.local.json`: módulos para desenvolvimento.
- `public/config/app-config.production.json` e
  `public/config/mfe-importmaps.production.json`: modelos de produção.

Na implantação, publique o conteúdo do `app-config.production.json` como
`config/app-config.json` e preencha as URLs reais no import map de produção.
O proxy local não faz parte do build: produção precisa hospedar o bundle e
configurar o servidor e, quando necessário, CORS.
Não é necessário recompilar o JavaScript do root para mudar essas configurações.
O servidor deve servir os arquivos como JSON, sem retornar o HTML de fallback
para arquivos ausentes. Configurações públicas não devem conter segredos.

## Adicionar um microfrontend

O import map local já aponta para os protótipos Auth e Person. Exemplo para outro MFE:

```json
{
  "imports": {
    "@academico/alunos": "http://localhost:9001/main.js"
  },
  "manifest": [
    { "entrypoint": "/alunos", "module": "@academico/alunos" },
    { "entrypoint": "/matriculas", "module": "@academico/alunos" }
  ]
}
```

`imports` associa nomes a URLs; URLs relativas são resolvidas em relação ao
arquivo de import map. `manifest` é uma convenção deste root, não uma parte
do padrão de import maps: cada rota deve começar por `/` e apontar para um
módulo em `imports`. Um mesmo módulo pode ter várias rotas. Rotas duplicadas
ou sobrepostas entre módulos diferentes são rejeitadas.

Ao acessar uma rota ou uma rota filha, o Single-SPA carrega o módulo e
executa seus ciclos de vida. O MFE deve ser publicado em formato compatível
com SystemJS e exportar `bootstrap`, `mount` e `unmount`. Para servidores em
outras origens, configure CORS no servidor do MFE. O servidor do root deve
redirecionar rotas de navegação para o `index.html` para permitir atualização
direta da página.

Esta base faz o registro por rota; a definição e progressão de jornadas,
comunicação entre MFEs e compartilhamento de dependências ainda não foram
implementados. O Single-SPA do root é empacotado pelo Angular; não configure
um segundo Single-SPA compartilhado no import map sem planejar o uso de uma
única instância.
