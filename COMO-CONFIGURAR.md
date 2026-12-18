# Como ligar o site à planilha do Google

Com isso, todo mundo vê e edita os mesmos produtos, em qualquer computador. Leva uns 5 minutos.

## 1. Criar a planilha

1. Abra https://sheets.new (com a conta Google do grupo ou a sua).
2. Dê um nome, por exemplo **Precificação das oficinas**.
3. Não precisa criar abas: **Produtos**, **Insumos** e **Histórico** são criadas sozinhas no primeiro salvamento.

## 2. Colar o script

1. Na planilha, vá em **Extensões → Apps Script**.
2. Apague o que estiver no editor e cole todo o conteúdo de [`apps-script/Codigo.gs`](apps-script/Codigo.gs).
3. Na linha `const SENHA = 'troque-esta-senha';`, troque pela senha do grupo (só quem tiver essa senha consegue salvar).
4. Clique em **Salvar** (ícone de disquete).

## 3. Publicar o script como App da Web

1. Clique em **Implantar → Nova implantação**.
2. Na engrenagem ao lado de "Selecionar tipo", escolha **App da Web**.
3. Preencha:
   - **Executar como:** Eu
   - **Quem pode acessar:** Qualquer pessoa
4. Clique em **Implantar** e autorize o acesso com a sua conta. Se aparecer "O Google não verificou este app", clique em **Avançado → Acessar (não seguro)**. É seguro porque o script é seu.
5. Copie o **URL do app da Web** (termina em `/exec`).

## 4. Ligar o site

No `index.html`, cole o link nesta linha:

```js
const SHEETS_URL='https://script.google.com/macros/s/.../exec';
```

Envie a mudança para o GitHub. Em cerca de 1 minuto o site já lê e grava na planilha.

## Como funciona no dia a dia

- Ao abrir, o site carrega os produtos da planilha.
- Depois de editar, clique em **Salvar na planilha** (a barra de baixo avisa quando há alterações não salvas). A senha e o seu nome ficam lembrados neste navegador.
- Se outra pessoa salvou depois que você abriu o site, ele avisa. Você pode **Recarregar da planilha** ou **Salvar por cima**.
- Dá para editar direto na planilha também (abas Produtos e Insumos). O site mostra a mudança na próxima vez que abrir ou recarregar.
- Cada salvamento acrescenta uma linha na aba **Histórico** com data, nome e todos os dados. Essa aba nunca é apagada pelo site. Para voltar a uma versão antiga, use essa aba ou **Arquivo → Histórico de versões**.

## Se mudar o script depois

Em **Implantar → Gerenciar implantações**, edite a implantação existente e escolha **Nova versão**. Assim o link continua o mesmo.
