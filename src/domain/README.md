# Representacao de data e horario

- `scheduledAt` no dominio e na API representa um instante absoluto em ISO 8601 com offset ou `Z`; o offset deve representar o horario real. Datas civis como `YYYY-MM-DD` sao usadas apenas na UI/agenda.
- Horario civil da agenda e interpretado no fuso `America/Sao_Paulo`, nunca pelo timezone local do navegador.
- Funcoes dependentes de tempo recebem `now` explicitamente. `scheduledAt === now` nao e futuro nem passado; a disponibilidade fica desabilitada no instante exato para acoes dependentes de tempo.
- Conversoes entre API, dominio e UI devem ser feitas por adaptadores de data/timezone; nao usar `new Date('YYYY-MM-DD')`.
