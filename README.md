# X-Mapper | Integrador XML para SQL

O **X-Mapper** é uma ferramenta web de nível empresarial desenvolvida para simplificar e automatizar o processo de ETL (Extract, Transform, Load) de arquivos XML (com foco em NF-e brasileira) para scripts de inserção SQL.

Desenvolvido para aumentar a produtividade de desenvolvedores e analistas de dados, eliminando a necessidade de escrever scripts de migração manualmente.

---

## 🚀 Funcionalidades Principais

### 1. Processamento e Parsing
*   **Parser SQL (DDL)**: Interpreta comandos `CREATE TABLE` para extrair automaticamente a estrutura da tabela, nomes de colunas e tipos de dados.
*   **Parser XML Dinâmico**: Lê arquivos XML, varre a estrutura de árvore e lista todos os caminhos (XPaths) disponíveis com exemplos de valores reais.

### 2. Mapeamento Inteligente
*   **Interface Visual "De/Para"**: Conecte colunas SQL a tags XML através de uma interface limpa.
*   **Auto-Mapeamento (Smart Matching)**: O sistema sugere automaticamente vínculos baseados em:
    *   Nome exato (Ex: Coluna `numero` -> Tag `<numero>`)
    *   Sufixo com Underline (Ex: Coluna `nfe_valor` -> Tag `<valor>`)
*   **Indicação Visual**: Campos mapeados automaticamente são destacados com um ícone "Sparkles" ✨.

### 3. Controles de Dados Avançados
*   **Valores Fixos/Padrão**: Defina valores constantes para colunas que não existem no XML.
*   **Tipagem Forte**: Inputs adaptados ao tipo SQL:
    *   *BIT/BOOLEAN*: Toggle visual (Ligado/Desligado/Null).
    *   *DATE/DATETIME*: Seletores de data.
    *   *VARCHAR*: Inputs de texto com contador de caracteres baseado no tamanho da coluna (ex: `VARCHAR(50)`).
*   **Ignorar Colunas**: Opção para excluir colunas específicas do script final.

### 4. 🛡️ Integridade de Dados (Anti-Duplicidade)
*   **Verificação de Existência**: Permite selecionar uma **Chave Única** (ex: `id_nota`, `chave_acesso`).
*   **Geração Condicional**: O script SQL gerado incluirá automaticamente blocos `IF NOT EXISTS` para evitar erros de chave primária duplicada ao rodar o script múltiplas vezes.

### 5. Modo em Lote (Batch Processing)
*   **Processamento em Massa**: Processe dezenas ou centenas de arquivos XML de uma única vez.
*   **Uso de Templates**: Reutilize mapeamentos salvos (`.json`) para garantir consistência entre importações.
*   **Script Unificado**: Gera um único arquivo SQL contendo os inserts de todos os arquivos processados, separando-os por comentários.

### 6. Gestão de Templates
*   **Salvar/Carregar**: Exporte suas configurações de mapeamento para arquivos JSON e compartilhe com a equipe ou use posteriormente.

---

## 🛠️ Stack Tecnológica

*   **Frontend**: React.js 19
*   **Linguagem**: TypeScript
*   **Estilização**: Tailwind CSS (Paleta Enterprise Dark Green)
*   **Ícones**: Lucide React
*   **Build Tool**: Vite

---

## 📖 Como Usar

### Modo Único (Criação de Mapeamento)
1.  **Configuração**: Cole seu script `CREATE TABLE` e faça upload de um XML de exemplo.
2.  **Mapeamento**:
    *   O sistema tentará vincular campos automaticamente.
    *   Ajuste os vínculos manualmente usando o dropdown de busca.
    *   Defina valores fixos ou ignore campos se necessário.
    *   (Opcional) Selecione uma coluna para verificação de duplicidade na barra de ferramentas.
3.  **Resultado**: Visualize o script SQL, copie para a área de transferência ou salve o Template para uso futuro.

### Modo em Lote (Execução)
1.  **Configuração**: Mude a chave para "Modo Lote".
2.  **Template**: Carregue um arquivo de template (`.json`) salvo anteriormente.
3.  **Arquivos**: Selecione múltiplos arquivos XML do seu computador.
4.  **Processar**: Clique em "Processar Lote" para gerar o script massivo.

---

## 🎨 Design System

A aplicação utiliza um tema **Light Mode** profissional com acentos em **Dark Green** (`emerald-900`) para transmitir confiança e sobriedade, características essenciais em ferramentas de dados corporativas.

---

*Desenvolvido com foco em UX e produtividade.*
