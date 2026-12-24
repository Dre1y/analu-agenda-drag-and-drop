# Analu — Agenda com drag and drop

Aplicação React/TypeScript desenvolvida para o desafio técnico "Agenda com drag and drop". O projeto apresenta uma agenda semanal, filtros, regras de disponibilidade das ações, modais de remarcação e cancelamento, layout responsivo e recursos adicionais.

## Tecnologias

- React 19 e React DOM
- TypeScript 6
- Vite 8
- Vitest e Testing Library
- Playwright
- ESLint
- `date-fns` e `date-fns-tz`

## Funcionalidades

- Navegação semanal e botão "Hoje".
- Faixa com sete dias, contagem de consultas e seleção do dia.
- Lista cronológica das consultas do dia.
- Busca por paciente.
- Filtros por profissional e status.
- Menu próprio de ações, sem biblioteca pronta de dropdown ou menu.
- Itens desabilitados sempre visíveis no menu.
- Modais de remarcação e cancelamento.
- Estados de carregamento, vazio, erro e feedback.
- Layout para desktop e dispositivos móveis.
- Navegação móvel e painel móvel de filtros.
- API e serviço mock com latência e falhas configuráveis.
- Drag and drop nativo.
- Alternância entre as visualizações "Lista" e "Calendário semanal".
- Sincronização da semana, do dia selecionado e dos filtros com a URL.
- Mutations otimistas para algumas atualizações de status e cancelamentos, com reversão em caso de falha.

## Funcionalidades com validação limitada

- O calendário semanal foi implementado e possui teste de alternância e quantidade de slots.
- O drag and drop não possui validação E2E completa no calendário.
- A auditoria automatizada completa de acessibilidade não foi consolidada.
- Remarcação, cancelamento e drag and drop não possuem cobertura E2E completa nesta entrega.

## Como executar

Pré-requisitos: Node.js e npm.

```bash
npm install
npm run dev
```

## Comandos disponíveis

```bash
npm run dev
npm run build
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run preview
```

Na primeira execução do Playwright em uma nova máquina:

```bash
npx playwright install chromium
npm run test:e2e
```

## Arquitetura

```text
src/
  components/       Interface e testes de componentes
  domain/           Tipos, regras puras e utilitários de tempo
  mocks/            Dados fictícios
  services/         Contrato e implementação mock
  test/             Configuração dos testes
  App.tsx           Composição da agenda
  App.css           Estilos
e2e/                Testes Playwright
design/             Referências visuais
```

As regras de disponibilidade ficam em `src/domain/actions.ts`, não em componentes JSX.

## Regras das ações

- **Confirmar:** status `AWAITING_CONFIRMATION` e horário futuro.
- **Remarcar:** status diferente de `CANCELED` e `COMPLETED`.
- **Cancelar:** status diferente de `CANCELED` e `COMPLETED`.
- **Realizada:** horário passado e status `AWAITING_CONFIRMATION` ou `CONFIRMED`.
- **Não compareceu:** horário passado e status `AWAITING_CONFIRMATION` ou `CONFIRMED`.

No instante exato em que `scheduledAt === now`, a consulta não é considerada futura nem passada. As ações dependentes desse instante ficam desabilitadas.

## Fuso horário

A agenda usa `America/Sao_Paulo` como fuso de negócio. A aplicação separa a data civil da agenda do instante representado pelas strings ISO.

Os dados mock usam horários ISO com deslocamento `-03:00`. No Playwright, o navegador é configurado com `America/Los_Angeles` em um teste que verifica a data civil de São Paulo.

## Estado na URL

O estado da agenda pode ser restaurado pelos parâmetros:

- `week`
- `date`
- `professional`
- `status`
- `search`

Datas e status inválidos recebem valores padrão seguros. As alterações são sincronizadas com o histórico do navegador.

## API mock

`MockAgendaRepository` fornece listagens e atualizações assíncronas. Ele aceita:

- `latencyMs`;
- `failureRate`;
- `failNextRequests`;
- `reset()`.

Exemplo:

```ts
const repository = new MockAgendaRepository({
  latencyMs: 250,
  failureRate: 0,
})

repository.configureFailures(1)
```

## Menu de ações

O menu foi implementado no projeto sem Radix, shadcn, Headless UI ou biblioteca equivalente.

Comportamentos implementados:

- abertura por clique, Enter e Espaço;
- fechamento por Escape;
- retorno de foco ao acionador;
- navegação por setas entre itens habilitados;
- itens desabilitados visíveis com `aria-disabled`;
- fechamento por clique fora;
- reposicionamento em redimensionamento e rolagem da página.

O fluxo de Tab e o comportamento em todas as bordas da viewport ainda precisam de cobertura Playwright mais ampla.

## Drag and drop e calendário

O projeto possui drag and drop nativo sobre a faixa semanal e os cards, além de uma visualização de calendário semanal com slots por dia e horário.

O repositório revalida conflitos de profissional e horário. Consultas canceladas ou realizadas não podem ser arrastadas. O modal de remarcação continua disponível como alternativa.

O drag and drop é um recurso adicional e não substitui os fluxos principais.

## Dados e segurança

- Os dados são fictícios.
- Não há backend real.
- As atualizações existem apenas enquanto o repositório mock estiver ativo.
- Nenhum segredo ou token foi utilizado pela aplicação.

## Limitações conhecidas

- Não há backend persistente.
- A remarcação otimista não está consolidada no modal.
- O drag and drop no calendário não possui teste E2E completo.
- A auditoria automatizada completa de acessibilidade não está consolidada.
- O Playwright exige que o Chromium esteja instalado em ambientes novos.
- A fidelidade visual pixel a pixel depende de validação no navegador.

## Checklist

- [x] Agenda semanal e navegação.
- [x] Sete dias e contagens.
- [x] Filtros e busca.
- [x] Pelo menos 30 consultas fictícias e 2 profissionais.
- [x] Menu próprio.
- [x] Regras do domínio cobertas por testes unitários.
- [x] Modal de remarcação.
- [x] Confirmação de cancelamento.
- [x] Estados vazio, carregamento, erro e feedback.
- [x] Responsividade para dispositivos móveis.
- [x] Estado na URL.
- [x] Fuso de negócio.
- [x] Drag and drop como recurso adicional.
- [x] Visualização de calendário semanal.
- [ ] Cobertura E2E completa de todas as ações.
- [ ] Auditoria completa de acessibilidade.
- [ ] Drag and drop E2E completo no calendário.
- [ ] Capturas de tela atualizadas da aplicação.
