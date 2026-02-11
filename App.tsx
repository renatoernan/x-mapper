import React, { useState, useEffect } from 'react';
import { 
  Database, 
  FileCode, 
  ArrowRight, 
  Save, 
  Upload, 
  Download, 
  Play, 
  Copy, 
  CheckCircle2, 
  AlertCircle,
  Layers,
  FileJson,
  FileStack,
  ToggleLeft,
  ToggleRight,
  ShieldCheck
} from 'lucide-react';
import { parseSqlCreate, parseXmlFile, generateInsertScript, readTextFromFile } from './services/parserService';
import { MappingRow } from './components/MappingRow';
import { Tooltip } from './components/Tooltip';
import { TableSchema, XmlStructure, MappingItem, Template } from './types';

function App() {
  // --- State ---
  const [activeTab, setActiveTab] = useState<'setup' | 'mapping' | 'result'>('setup');
  
  // Mode State
  const [isBatchMode, setIsBatchMode] = useState(false);

  // Input Data (Common)
  const [sqlContent, setSqlContent] = useState<string>('');
  
  // Input Data (Single Mode)
  const [xmlFile, setXmlFile] = useState<File | null>(null);
  
  // Input Data (Batch Mode)
  const [batchTemplate, setBatchTemplate] = useState<Template | null>(null);
  const [batchFiles, setBatchFiles] = useState<FileList | null>(null);

  // Parsed Data
  const [tableSchema, setTableSchema] = useState<TableSchema | null>(null);
  const [xmlStructure, setXmlStructure] = useState<XmlStructure | null>(null);
  
  // Mapping State
  const [mappings, setMappings] = useState<MappingItem[]>([]);
  const [duplicityKey, setDuplicityKey] = useState<string>("");
  
  // Output
  const [generatedSql, setGeneratedSql] = useState<string>('');
  const [copySuccess, setCopySuccess] = useState(false);

  // --- Handlers ---

  const handleSqlChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setSqlContent(e.target.value);
  };

  const handleXmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setXmlFile(e.target.files[0]);
    }
  };

  const handleBatchTemplateUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const template = JSON.parse(event.target?.result as string) as Template;
        setBatchTemplate(template);
      } catch (err) {
        alert("Erro ao ler o arquivo de template. Certifique-se de que é um JSON válido.");
      }
    };
    reader.readAsText(file);
  };

  const handleBatchFilesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setBatchFiles(e.target.files);
    }
  };

  // Logic for Single Mode Processing (Goes to Mapping)
  const processInputs = async () => {
    // 1. Parse SQL
    const schema = parseSqlCreate(sqlContent);
    if (!schema) {
      alert("Erro ao ler o script SQL. Verifique se é um comando CREATE TABLE válido.");
      return;
    }
    
    if (schema.columns.length === 0) {
      alert("Não foi possível identificar colunas no script SQL. Verifique o formato (ex: [Nome] [Tipo]).");
      return;
    }

    setTableSchema(schema);

    // 2. Parse XML
    if (!xmlFile) {
      alert("Por favor, faça upload de um arquivo XML.");
      return;
    }
    
    try {
      const xmlData = await parseXmlFile(xmlFile);
      setXmlStructure(xmlData);

      // 3. Initialize Mappings
      const newMappings: MappingItem[] = schema.columns.map(col => ({
        id: col.name,
        sqlColumn: col.name,
        sqlType: col.type,
        xmlPath: '',
        defaultValue: '',
        isIgnored: false,
        isAutoMapped: false
      }));

      // Auto-match Logic
      newMappings.forEach(m => {
        const lowerSql = m.sqlColumn.toLowerCase();
        
        // Strategy 1: Exact Name Match (Full column name matches XML tag)
        let match = xmlData.paths.find(p => {
          const parts = p.split('/');
          const leaf = parts[parts.length - 1];
          return leaf.toLowerCase() === lowerSql;
        });

        // Strategy 2: Underscore Split (e.g., nfe_numero -> matches 'numero')
        if (!match && lowerSql.includes('_')) {
            const parts = lowerSql.split('_');
            // Check if we have a second element (index 1)
            if (parts.length >= 2) {
                const potentialTag = parts[1];
                match = xmlData.paths.find(p => {
                    const xmlParts = p.split('/');
                    const leaf = xmlParts[xmlParts.length - 1];
                    return leaf.toLowerCase() === potentialTag;
                });
            }
        }

        if (match) {
            m.xmlPath = match;
            m.isAutoMapped = true;
        }
      });

      setMappings(newMappings);
      setDuplicityKey(""); // Reset key
      setActiveTab('mapping');

    } catch (error) {
      console.error(error);
      alert("Erro ao ler o arquivo XML.");
    }
  };

  // Logic for Batch Mode Processing (Goes directly to Result)
  const processBatch = async () => {
      if (!batchTemplate || !batchFiles || batchFiles.length === 0) return;

      // In Batch Mode, we do NOT parse the SQL input. We trust the Template.
      const tableName = batchTemplate.tableName;
      const templateMappings = batchTemplate.mappings;
      const templateKey = batchTemplate.duplicityKeyColumn;

      let finalScript = `-- Script gerado em lote por X-Mapper\n-- Data: ${new Date().toLocaleString('pt-BR')}\n-- Template: ${batchTemplate.name}\n-- Tabela Alvo: ${tableName}`;
      if (templateKey) {
          finalScript += `\n-- Verificação de Duplicidade: Coluna [${templateKey}]`;
      }
      finalScript += `\n\n`;

      try {
          for (let i = 0; i < batchFiles.length; i++) {
              const file = batchFiles[i];
              const xmlContent = await readTextFromFile(file);
              
              // Use the template mappings directly
              const script = generateInsertScript(tableName, templateMappings, xmlContent, templateKey);
              
              finalScript += `-- Arquivo: ${file.name}\n`;
              finalScript += script + '\n\n';
          }
          
          setGeneratedSql(finalScript);
          setActiveTab('result');

      } catch (err) {
          console.error(err);
          alert("Erro ao processar os arquivos do lote. Verifique se o XML corresponde ao template.");
      }
  };

  const updateMapping = (id: string, field: keyof MappingItem, value: any) => {
    setMappings(prev => prev.map(m => m.id === id ? { ...m, [field]: value } : m));
  };

  const handleGenerate = () => {
    if (!tableSchema || !xmlStructure) return;
    const sql = generateInsertScript(tableSchema.tableName, mappings, xmlStructure.parsedObject, duplicityKey);
    setGeneratedSql(sql);
    setActiveTab('result');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedSql);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const handleSaveTemplate = () => {
    if (!tableSchema) return;
    const template: Template = {
      name: `Template - ${tableSchema.tableName}`,
      tableName: tableSchema.tableName,
      mappings: mappings,
      duplicityKeyColumn: duplicityKey || undefined
    };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xmapper-${tableSchema.tableName}.json`;
    a.click();
  };

  const handleLoadTemplate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const template = JSON.parse(event.target?.result as string) as Template;
        if (tableSchema && template.tableName !== tableSchema.tableName) {
          if(!confirm(`O template é para a tabela "${template.tableName}" mas você definiu "${tableSchema.tableName}". Deseja aplicar mesmo assim?`)) {
            return;
          }
        }
        
        if (tableSchema) {
             const newMappings = mappings.map(currentMap => {
                const savedMap = template.mappings.find(m => m.sqlColumn === currentMap.sqlColumn);
                return savedMap ? { ...currentMap, ...savedMap } : currentMap;
             });
             setMappings(newMappings);
             if (template.duplicityKeyColumn) {
                 setDuplicityKey(template.duplicityKeyColumn);
             }
        } else {
             alert("Defina o SQL primeiro para carregar o template.");
        }
      } catch (err) {
        alert("Erro ao carregar template JSON.");
      }
    };
    reader.readAsText(file);
  };

  // --- Render ---

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-brand-900 text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-brand-500 p-2 rounded-lg">
              <Database size={20} className="text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">X-Mapper <span className="text-brand-300 font-light text-sm ml-2">XML to SQL Integrator</span></h1>
          </div>
          <div className="text-xs text-brand-200 hidden sm:block">
            v1.3.0 &bull; Enterprise Edition
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Progress Stepper */}
        <div className="mb-8">
            <nav aria-label="Progress">
            <ol role="list" className="space-y-4 md:flex md:space-y-0 md:space-x-8">
                {['setup', 'mapping', 'result'].map((step, index) => {
                    const stepNames = { setup: 'Configuração', mapping: 'Mapeamento', result: 'Resultado' };
                    // In batch mode, skip mapping visual
                    if (isBatchMode && step === 'mapping') return null;

                    const isActive = activeTab === step;
                    const isCompleted = 
                        (step === 'setup' && activeTab !== 'setup') || 
                        (step === 'mapping' && activeTab === 'result');

                    return (
                        <li key={step} className="md:flex-1">
                            <div className={`group flex flex-col border-l-4 ${isActive ? 'border-brand-600' : isCompleted ? 'border-brand-400' : 'border-slate-200'} py-2 pl-4 md:border-l-0 md:border-t-4 md:pl-0 md:pt-4 md:pb-0`}>
                                <span className={`text-xs font-semibold uppercase tracking-wide ${isActive ? 'text-brand-600' : 'text-slate-500'}`}>
                                    Passo 0{index + 1}
                                </span>
                                <span className="text-sm font-medium">{stepNames[step as keyof typeof stepNames]}</span>
                            </div>
                        </li>
                    );
                })}
            </ol>
            </nav>
        </div>

        {/* Tab Content: Setup */}
        {activeTab === 'setup' && (
          <div className="animate-in fade-in duration-500">
            {/* Mode Switcher Toolbar */}
            <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-lg border border-slate-200 shadow-sm">
                <div>
                   <h2 className="text-base font-semibold text-slate-800">Tipo de Processamento</h2>
                   <p className="text-xs text-slate-500">Escolha entre criar um novo mapeamento ou processar vários arquivos.</p>
                </div>
                <div className="flex items-center gap-3 bg-slate-100 p-1 rounded-full">
                    <button
                        onClick={() => setIsBatchMode(false)}
                        className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${!isBatchMode ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Único (Criar)
                    </button>
                    <button
                        onClick={() => setIsBatchMode(true)}
                        className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${isBatchMode ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Em Lote (Executar)
                    </button>
                </div>
            </div>

            <div className="flex flex-col gap-6">
                
                {/* SINGLE MODE UI */}
                {!isBatchMode && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* SQL Input Card */}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                                <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                                <Database size={18} className="text-brand-700" />
                                Origem SQL (DDL)
                                </h2>
                            </div>
                            <div className="p-6 flex-grow">
                                <textarea
                                value={sqlContent}
                                onChange={handleSqlChange}
                                placeholder="CREATE TABLE NFe_Import (&#10;  id_nota INT PRIMARY KEY,&#10;  numero_nota VARCHAR(50),&#10;  emitente_cnpj VARCHAR(14),&#10;  valor_total DECIMAL(10,2)&#10;);"
                                className="w-full h-full min-h-[300px] font-mono text-sm border-slate-300 rounded-md shadow-sm focus:border-brand-500 focus:ring focus:ring-brand-200 focus:ring-opacity-50 p-3 bg-slate-50"
                                />
                            </div>
                        </div>

                        {/* Single XML Upload */}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-full">
                            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100">
                                <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                                <FileCode size={18} className="text-brand-700" />
                                Fonte de Dados XML
                                </h2>
                            </div>
                            <div className="p-6 flex-grow flex flex-col items-center justify-center border-2 border-dashed border-slate-200 m-6 rounded-lg bg-slate-50 hover:bg-brand-50 hover:border-brand-300 transition-all">
                                <div className="text-center p-6">
                                <Upload className="mx-auto h-12 w-12 text-slate-400 mb-4" />
                                <p className="text-sm text-slate-600 mb-2">
                                    Arraste e solte um arquivo XML para mapeamento.
                                </p>
                                <label className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-brand-700 hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 cursor-pointer">
                                    Selecionar Arquivo
                                    <input type="file" className="hidden" accept=".xml" onChange={handleXmlUpload} />
                                </label>
                                {xmlFile && (
                                    <div className="mt-4 flex items-center justify-center gap-2 text-brand-700 font-medium bg-brand-100 py-1 px-3 rounded-full text-xs">
                                    <CheckCircle2 size={14} />
                                    {xmlFile.name}
                                    </div>
                                )}
                                </div>
                            </div>
                            <div className="p-6 pt-0 mt-auto w-full">
                                <button
                                onClick={processInputs}
                                disabled={!sqlContent || !xmlFile}
                                className="w-full flex justify-center items-center gap-2 px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-brand-900 hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                >
                                Iniciar Mapeamento <ArrowRight size={18} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* BATCH MODE UI (Centered) */}
                {isBatchMode && (
                    <div className="max-w-4xl mx-auto w-full flex flex-col gap-6">
                        
                        {/* 1. Template Upload */}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                             <div className="bg-slate-50 px-6 py-3 border-b border-slate-100 flex justify-between">
                                <h2 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
                                    <FileJson size={18} className="text-brand-700" />
                                    1. Template de Mapeamento (.json)
                                </h2>
                             </div>
                             <div className="p-8">
                                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-brand-50 transition-colors">
                                    <div className="flex flex-col items-center justify-center">
                                        {batchTemplate ? (
                                            <div className="text-center">
                                                <div className="flex items-center justify-center bg-brand-100 p-2 rounded-full mb-2 mx-auto w-10 h-10">
                                                    <CheckCircle2 className="text-brand-600" size={24} />
                                                </div>
                                                <p className="text-base font-bold text-brand-800">{batchTemplate.name}</p>
                                                <div className="text-sm text-slate-500 mt-1">
                                                    Tabela: <span className="font-mono">{batchTemplate.tableName}</span>
                                                    {batchTemplate.duplicityKeyColumn && (
                                                        <span className="ml-2 flex items-center justify-center gap-1 text-xs bg-slate-100 px-2 py-0.5 rounded-full inline-flex">
                                                            <ShieldCheck size={12} /> Check: {batchTemplate.duplicityKeyColumn}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center">
                                                <Upload size={24} className="text-slate-400 mb-2" />
                                                <p className="text-sm font-medium text-slate-600">Carregar arquivo JSON do Template</p>
                                                <p className="text-xs text-slate-400 mt-1">Este arquivo contém as regras de mapeamento</p>
                                            </div>
                                        )}
                                    </div>
                                    <input type="file" className="hidden" accept=".json" onChange={handleBatchTemplateUpload} />
                                </label>
                             </div>
                        </div>

                        {/* 2. Multiple XML Upload */}
                        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                             <div className="bg-slate-50 px-6 py-3 border-b border-slate-100">
                                <h2 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
                                    <FileStack size={18} className="text-brand-700" />
                                    2. Arquivos XML em Lote
                                </h2>
                             </div>
                             <div className="p-8 flex-grow">
                                <label className="flex flex-col items-center justify-center w-full min-h-[160px] border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-brand-50 transition-colors">
                                    <div className="flex flex-col items-center justify-center">
                                        <Layers size={40} className="text-slate-400 mb-4" />
                                        <p className="mb-2 text-base text-slate-600"><span className="font-semibold text-brand-700">Clique para selecionar</span> multiplos arquivos XML</p>
                                        <p className="text-xs text-slate-400">Você pode selecionar centenas de arquivos de uma vez</p>
                                        {batchFiles && batchFiles.length > 0 && (
                                            <div className="mt-4 bg-brand-100 text-brand-800 text-sm font-medium px-4 py-1.5 rounded-full flex items-center gap-2">
                                                <CheckCircle2 size={16} />
                                                {batchFiles.length} arquivos prontos para processar
                                            </div>
                                        )}
                                    </div>
                                    <input type="file" className="hidden" accept=".xml" multiple onChange={handleBatchFilesUpload} />
                                </label>
                             </div>
                             <div className="p-6 pt-0 bg-white">
                                <button
                                    onClick={processBatch}
                                    disabled={!batchTemplate || !batchFiles || batchFiles.length === 0}
                                    className="w-full flex justify-center items-center gap-2 px-6 py-4 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-brand-900 hover:bg-brand-800 focus:outline-none ring-offset-2 focus:ring-2 focus:ring-brand-500 disabled:bg-slate-300 disabled:cursor-not-allowed transition-all"
                                >
                                    <Play size={20} fill="currentColor" /> Processar Lote
                                </button>
                             </div>
                        </div>
                    </div>
                )}
            </div>
          </div>
        )}

        {/* Tab Content: Mapping (Only Single Mode) */}
        {activeTab === 'mapping' && tableSchema && xmlStructure && (
          <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
             <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                <div className="flex-1">
                   <h2 className="text-lg font-bold text-slate-800">Mapeamento de Campos</h2>
                   <p className="text-sm text-slate-500">
                     Tabela Alvo: <span className="font-mono text-brand-700 font-medium">{tableSchema.tableName}</span>
                   </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
                   {/* Duplicity Checker */}
                   <div className="flex flex-col items-start gap-1">
                        <label className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                            <ShieldCheck size={12} /> Evitar Duplicidade Por:
                        </label>
                        <select 
                            value={duplicityKey}
                            onChange={(e) => setDuplicityKey(e.target.value)}
                            className="text-sm border-slate-300 rounded-md focus:border-brand-500 focus:ring focus:ring-brand-200 p-2 w-full sm:w-48 bg-slate-50"
                        >
                            <option value="">-- Sem verificação --</option>
                            {tableSchema.columns.map(col => (
                                <option key={col.name} value={col.name}>{col.name}</option>
                            ))}
                        </select>
                   </div>
                   <div className="h-8 w-px bg-slate-200 hidden sm:block mx-1"></div>

                   <div className="flex gap-2">
                        <Tooltip content="Carregar um modelo de mapeamento salvo (.json)">
                            <label className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                                <Upload size={16} /> <span className="hidden sm:inline">Carregar</span>
                                <input type="file" className="hidden" accept=".json" onChange={handleLoadTemplate} />
                            </label>
                        </Tooltip>
                        
                        <Tooltip content="Salvar o mapeamento atual e configurações em arquivo (.json)">
                            <button onClick={handleSaveTemplate} className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-50">
                                <Save size={16} /> <span className="hidden sm:inline">Salvar</span>
                            </button>
                        </Tooltip>

                        <Tooltip content="Processar dados e gerar comando INSERT">
                            <button 
                                onClick={handleGenerate}
                                className="flex items-center gap-2 px-4 py-2 bg-brand-900 text-white rounded-md text-sm font-medium hover:bg-brand-800 shadow-sm"
                            >
                                <Play size={16} /> Gerar SQL
                            </button>
                        </Tooltip>
                   </div>
                </div>
             </div>

             <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-visible">
                <div className="grid grid-cols-1 divide-y divide-slate-100">
                   <div className="hidden md:flex bg-slate-50 p-4 font-semibold text-xs text-slate-500 uppercase tracking-wider rounded-t-xl">
                      <div className="w-1/4">Coluna SQL</div>
                      <div className="w-1/3">Caminho XML (XPath)</div>
                      <div className="w-1/4">Valor Padrão / Fixo</div>
                      <div className="ml-auto">Opções</div>
                   </div>
                   {mappings.length === 0 && (
                      <div className="p-8 text-center text-slate-500">
                         Nenhuma coluna encontrada para mapear.
                      </div>
                   )}
                   {mappings.map(item => (
                      <MappingRow
                        key={item.id}
                        item={item}
                        xmlPaths={xmlStructure.paths}
                        sampleValues={xmlStructure.sampleValues}
                        onChange={updateMapping}
                      />
                   ))}
                </div>
             </div>
             <div className="flex justify-start">
               <button onClick={() => setActiveTab('setup')} className="text-slate-500 hover:text-brand-900 text-sm font-medium">
                 &larr; Voltar para Configuração
               </button>
             </div>
          </div>
        )}

        {/* Tab Content: Result */}
        {activeTab === 'result' && (
          <div className="animate-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-visible">
              <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center rounded-t-xl">
                <h2 className="font-semibold text-slate-800 flex items-center gap-2">
                  <FileCode size={18} className="text-brand-700" />
                  Script Gerado {isBatchMode && <span className="text-xs font-normal text-slate-500 ml-2">(Lote de {batchFiles?.length} arquivos)</span>}
                </h2>
                <Tooltip content="Copiar código para a área de transferência">
                  <button
                    onClick={handleCopy}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${copySuccess ? 'bg-green-100 text-green-800' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'}`}
                  >
                    {copySuccess ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                    {copySuccess ? 'Copiado!' : 'Copiar'}
                  </button>
                </Tooltip>
              </div>
              <div className="relative">
                <textarea
                  readOnly
                  value={generatedSql}
                  className="w-full h-96 font-mono text-sm p-6 bg-slate-900 text-slate-100 focus:outline-none resize-y"
                />
              </div>
              <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-between rounded-b-xl">
                 <button onClick={() => setActiveTab(isBatchMode ? 'setup' : 'mapping')} className="text-slate-600 hover:text-brand-900 text-sm font-medium border border-slate-300 px-4 py-2 rounded bg-white">
                   {isBatchMode ? 'Voltar para Início' : 'Voltar e Editar'}
                 </button>
                 <div className="flex items-center gap-2 text-xs text-slate-500">
                   <AlertCircle size={14} />
                   <span>Verifique os tipos de dados antes de executar em produção.</span>
                 </div>
              </div>
            </div>
          </div>
        )}

      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-slate-500">
            &copy; 2024 X-Mapper. Todos os direitos reservados.
          </p>
          <div className="flex gap-4 text-sm text-slate-500">
            <a href="#" className="hover:text-brand-700">Documentação</a>
            <a href="#" className="hover:text-brand-700">Privacidade</a>
            <a href="#" className="hover:text-brand-700">Suporte</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;