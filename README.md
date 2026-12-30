# Simulador de Abastecimentos — Rota Certa

Aplicação web estática para simulações fictícias de distribuição, independente do sistema operacional Rota Certa. Não registra operações reais nem emite documentos fiscais.

## Funcionalidades
- Período, total, faixa de valores, preço estimado por litro e quantidade opcional por UF.
- Distribuição percentual exata em centavos, com opção de valores distintos por UF.
- Visualização, cópia de colunas/tabela, CSV UTF-8 separado por ponto e vírgula e Excel .xlsx nativo com células numéricas, uma aba por UF e linha de total.
- Filtro por UF para exportar arquivos separados.
- Formato brasileiro: 4.567,89; litros: 123,456. O Excel utiliza seus separadores regionais para exibir células numéricas; configurado para português do Brasil, exibirá ponto de milhar e vírgula decimal. O CSV e a área de transferência sempre usam o formato pt-BR.

## Execução
Abra index.html em um navegador moderno ou sirva estes arquivos por hospedagem estática HTTPS. Nenhuma dependência, API, banco de dados ou credencial é necessária. A simulação fica na memória da página e não é enviada ao servidor.

## Manutenção
- index.html: interface.
- styles.css: identidade visual responsiva.
- app.js: cálculo, validação, cópia e exportação.
- A soma é validada em centavos. Os volumes são estimativas arredondadas para três casas decimais, separadamente dos valores financeiros.
- Cada arquivo e linha exportada é marcado como simulação.
