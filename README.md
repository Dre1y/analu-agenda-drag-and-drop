# Analu — Agenda com drag and drop

Aplicação React/TypeScript da agenda semanal da Analu, desenvolvida para o desafio técnico "Agenda com drag and drop". A interface permite navegar pelas semanas, consultar e filtrar atendimentos, executar ações sobre consultas e remarcar compromissos por modal ou arrastar e soltar.

## Stack

- React 19 e React DOM
- TypeScript 6
- Vite 8
- React Router DOM
- Vitest e Testing Library
- Playwright
- ESLint
- `date-fns` e `date-fns-tz` para utilitários de data

React, TypeScript e Vite foram mantidos da base aprovada para o projeto. Playwright cobre os fluxos E2E e Vitest/Testing Library cobrem domínio e componentes.

## Funcionalidades

### Implementadas

- Agenda semanal com navegação anterior/próxima e ação Hoje.
- Seleção dos sete dias da semana e contagem de consultas por dia.
- Lista cronológica das consultas do dia selecionado.
- Busca por paciente com normalização de maiúsculas/minúsculas e acentos.
- Filtros de profissional e status.
- Menu próprio de ações, implementado sem biblioteca pronta de dropdown/menu.
- Navegação por teclado do menu, estados desabilitados, Escape e retorno de foco.
- Modal de remarcação e diálogo de cancelamento.
- Estados de carregamento, vazio, erro e feedback.
- Layout responsivo para desktop e mobile.
- Navegação mobile/drawer e painel mobile de filtros.
- API/serviço mock assíncrono com latência e falhas configuráveis.
- Drag and drop nativo para remarcar consultas, com indicação de destinos e alternativa por modal.
- Atualização otimista e rollback no fluxo de drag and drop.

### Não validados nesta entrega

- Cobertura E2E completa de todos os fluxos descritos em C11.
- Testes Playwright específicos de drag and drop.
- Auditoria automatizada completa de acessibilidade.

Drag and drop é um bônus e não substitui os fluxos principais de remarcação.

## Como executar

Pré-requisitos: Node.js e npm.

```bash
npm install
npm run dev
```

A aplicação será servida pelo Vite no endereço informado no terminal.

## Comandos

```bash
npm run dev          # desenvolvimento
npm run build        # typecheck e build de produção
npm run typecheck    # typecheck
npm run lint         # ESLint
npm test             # testes unitários
npm run test:e2e     # Playwright
npm run test:e2e -- --reporter=line
npm run preview      # preview do build
```

Na primeira execução do Playwright em uma máquina nova:

```bash
npx playwright install chromium
npm run test:e2e
```

Os testes Playwright estão em `e2e/`.

## Arquitetura e estrutura

```text
src/
  components/       componentes de interface e seus testes
  domain/           tipos, regras puras e utilitários de tempo
  mocks/            profissionais e consultas fictícias
  services/         contrato do repositório e implementação mock
  test/             setup de testes
  App.tsx           composição da agenda
  App.css           estilos da aplicação
e2e/                testes Playwright
design/             referências visuais fora do bundle da aplicação
```

Regras de disponibilidade não ficam em componentes: elas são consultadas pela camada de domínio em `src/domain/actions.ts`. Componentes não acessam diretamente os arrays de mocks; o uso principal ocorre através do repositório.

## Regras das ações

Considerando o instante atual:

- **Confirmar:** somente `AWAITING_CONFIRMATION` e consulta futura.
- **Remarcar:** todos os status exceto `CANCELED` e `COMPLETED`.
- **Cancelar:** todos os status exceto `CANCELED` e `COMPLETED`.
- **Marcar realizada:** horário passado e status `AWAITING_CONFIRMATION` ou `CONFIRMED`.
- **Não compareceu:** horário passado e status `AWAITING_CONFIRMATION` ou `CONFIRMED`.

No limite temporal exato (`scheduledAt === now`), a consulta não é considerada futura nem passada. Ações dependentes desse instante ficam desabilitadas.

## Datas e fuso horário

A agenda usa o fuso de negócio `America/Sao_Paulo`, inclusive independentemente do fuso do navegador. Datas civis são tratadas separadamente de instantes UTC/ISO. O projeto evita parsing local ambíguo para combinações como data civil e horário.

Os dados mock usam horários no formato ISO com deslocamento `-03:00`. Consultas exibidas são convertidas para o fuso de negócio ao obter data e hora.

## Serviço/API fake

`MockAgendaRepository` implementa listagem de consultas, listagem de profissionais e atualização de consultas de modo assíncrono.

Exemplo:

```ts
const repository = new MockAgendaRepository({
  latencyMs: 250,
  failureRate: 0,
})

repository.configureFailures(1) // próxima requisição falha
```

Opções:

- `latencyMs`: atraso artificial centralizado.
- `failureRate`: probabilidade aleatória de falha.
- `failNextRequests`: quantidade de próximas requências que falharão.
- `reset()`: restaura o estado dos dados mock.

O repositório valida ações e transições antes de persistir em memória.

## Acessibilidade

O menu de ações foi implementado especificamente para este projeto, sem Radix, shadcn, Headless UI ou bibliotecas equivalentes de dropdown/menu.

Comportamentos implementados incluem:

- acionador com `aria-haspopup`, `aria-expanded` e nome contextualizado;
- abertura por clique, Enter e Espaço;
- Escape fecha e restaura o foco;
- navegação por setas entre itens habilitados;
- itens indisponíveis visíveis e marcados com `aria-disabled`;
- fechamento por clique fora;
- posicionamento recalculado em resize/scroll;
- modais nativos com foco e fechamento por Escape conforme cada fluxo;
- áreas de toque e layout adaptado no mobile.

Os limites desta implementação devem ser considerados em C11: a auditoria automatizada completa e todos os fluxos E2E solicitados ainda não estão consolidados nesta entrega.

## Drag and drop

A implementação utiliza os eventos nativos de arrastar e soltar do HTML. Consultas canceladas ou realizadas não são arrastáveis. Destinos conflitantes ou inválidos recebem indicação visual.

O repositório mock revalida conflito de profissional/horário antes de persistir. Na interface, a atualização é otimista e reverte em caso de falha. O modal de remarcação continua disponível como alternativa acessível.

Não foram adicionadas dependências específicas de drag and drop.

## Dados e segurança

- Os dados são fictícios e não representam pessoas reais.
- Nenhum segredo ou token foi utilizado nesta aplicação.
- Antes de publicar, mantenha a revisão final de dados pessoais e arquivos sensíveis.

## Limitações conhecidas

- Não há backend real; os dados são mantidos em memória pelo repositório mock.
- Atualizações podem reiniciar ao recarregar ou recriar o repositório.
- O painel mobile de filtros não substitui o fluxo desktop de filtros em todos os contextos de teste.
- Playwright pode exigir `npx playwright install chromium` em ambientes novos.
- Drag and drop tem validação básica de conflito e não substitui regras completas de disponibilidade de agenda.

## Checklist de conformidade

- [x] Agenda semanal e navegação.
- [x] Dias, datas e contagem de consultas.
- [x] Seleção de dia e lista cronológica.
- [x] Filtros e busca.
- [x] Pelo menos 2 profissionais e 30 consultas fictícias.
- [x] Menu próprio e acessível.
- [x] Modal de remarcação.
- [x] Confirmação de cancelamento e ações de status.
- [x] Estados vazios/loading/erro.
- [x] Responsividade mobile.
- [x] Fuso de negócio `America/Sao_Paulo`.
- [x] Drag and drop bônus.
