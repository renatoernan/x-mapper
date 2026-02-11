import React from 'react';
import { MappingItem } from '../types';
import { Link, Ban, X, Sparkles } from 'lucide-react';
import { SearchableSelect } from './SearchableSelect';
import { Tooltip } from './Tooltip';

interface MappingRowProps {
  item: MappingItem;
  xmlPaths: string[];
  sampleValues: Record<string, string>;
  onChange: (id: string, field: keyof MappingItem, value: any) => void;
}

// Helper to determine input constraints based on SQL Type
const getSqlMetadata = (sqlType: string) => {
  const lower = sqlType.toLowerCase();
  
  // Boolean / Bit
  if (lower.includes('bit') || lower.includes('boolean')) {
      return { type: 'boolean' };
  }
  
  // Numeric types
  if (lower.match(/\b(int|smallint|tinyint|bigint|decimal|numeric|money|float|real)\b/)) {
    return { type: 'number' };
  }
  
  // Date types
  if (lower.includes('date') || lower.includes('time')) {
      return { type: 'date' }; 
  }

  // String types with length
  const match = lower.match(/\((\d+|max)\)/);
  if (match) {
    if (match[1] === 'max') return { type: 'string', maxLength: undefined };
    return { type: 'string', maxLength: parseInt(match[1], 10) };
  }
  
  // Default to string
  return { type: 'string', maxLength: undefined };
};

export const MappingRow: React.FC<MappingRowProps> = ({ item, xmlPaths, sampleValues, onChange }) => {
  const isIgnored = item.isIgnored;
  const meta = getSqlMetadata(item.sqlType);
  const isDisabled = isIgnored || !!item.xmlPath;

  // Transform XML paths into options format for the Select component
  const options = xmlPaths.map(path => ({
    value: path,
    label: path,
    subLabel: sampleValues[path] ? `Ex: ${sampleValues[path].substring(0, 40)}${sampleValues[path].length > 40 ? '...' : ''}` : undefined
  }));

  const renderFixedValueInput = () => {
    // 1. Boolean / BIT Toggle
    if (meta.type === 'boolean') {
        const val = item.defaultValue;
        const isTrue = val === '1';
        const isFalse = val === '0';
        const isSet = isTrue || isFalse;

        return (
            <div className="flex items-center gap-3 h-[38px]">
                <button
                    onClick={() => {
                        if (isDisabled) return;
                        // Toggle logic: If 1 -> 0. If 0 or NULL -> 1.
                        const newVal = isTrue ? '0' : '1';
                        onChange(item.id, 'defaultValue', newVal);
                    }}
                    disabled={isDisabled}
                    type="button"
                    title={isTrue ? "Valor: 1 (True)" : isFalse ? "Valor: 0 (False)" : "Valor: NULL"}
                    className={`
                        relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none 
                        ${isTrue ? 'bg-brand-600' : 'bg-slate-300'}
                        ${isDisabled ? 'opacity-40 cursor-not-allowed' : ''}
                    `}
                >
                    <span
                        aria-hidden="true"
                        className={`
                            pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out
                            ${isTrue ? 'translate-x-5' : 'translate-x-0'}
                        `}
                    />
                </button>
                <div className="flex flex-col min-w-[60px]">
                    <span className={`text-xs font-medium ${isDisabled ? 'text-slate-400' : 'text-slate-700'}`}>
                        {isTrue ? 'Ligado (1)' : isFalse ? 'Desligado (0)' : 'Nulo'}
                    </span>
                </div>
                {!isDisabled && isSet && (
                     <Tooltip content="Limpar valor (definir como NULL)">
                        <button 
                            onClick={() => onChange(item.id, 'defaultValue', '')}
                            className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-full transition-colors"
                        >
                            <X size={14} />
                        </button>
                    </Tooltip>
                )}
            </div>
        );
    }

    // 2. Standard Inputs (Text, Number, Date)
    const placeholder = isDisabled 
        ? (item.xmlPath ? "Mapeado via XML" : "Ignorado") 
        : meta.type === 'date' ? 'AAAA-MM-DD'
        : meta.maxLength ? `Máx ${meta.maxLength} caracteres`
        : "Valor fixo (opcional)";

    const inputType = meta.type === 'number' ? 'number' : meta.type === 'date' ? 'date' : 'text';

    return (
        <div className="relative w-full">
            <input
                type={inputType}
                disabled={isDisabled}
                placeholder={placeholder}
                maxLength={meta.maxLength}
                value={item.defaultValue}
                onChange={(e) => onChange(item.id, 'defaultValue', e.target.value)}
                className={`
                    w-full text-sm border-slate-300 rounded-md shadow-sm 
                    focus:border-brand-500 focus:ring focus:ring-brand-200 focus:ring-opacity-50 
                    p-2 border disabled:bg-slate-100 disabled:text-slate-400 transition-all
                    ${meta.type === 'date' ? 'min-h-[38px]' : ''} 
                    ${meta.maxLength && !isDisabled ? 'pr-12' : ''}
                `}
            />
            {meta.maxLength && !isDisabled && (
                 <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none bg-white/80 px-1">
                    {item.defaultValue.length}/{meta.maxLength}
                 </div>
            )}
        </div>
    );
  };

  return (
    <div className={`flex flex-col md:flex-row items-start md:items-center gap-4 p-4 border-b border-slate-100 last:rounded-b-xl ${isIgnored ? 'bg-slate-50 opacity-60' : 'bg-white hover:bg-slate-50'} transition-colors duration-200`}>
      
      {/* SQL Column (Source) */}
      <div className="w-full md:w-1/4 flex items-center gap-2">
        <Tooltip content={`Tipo SQL: ${item.sqlType}`}>
            <div className="p-2 bg-brand-50 rounded-md text-brand-900 cursor-help flex-shrink-0">
              <Link size={16} />
            </div>
        </Tooltip>
        <div className="flex flex-col overflow-hidden">
          <span className="font-semibold text-slate-700 text-sm truncate" title={item.sqlColumn}>{item.sqlColumn}</span>
          <span className="text-xs text-slate-400 font-mono truncate">{item.sqlType}</span>
        </div>
      </div>

      {/* XML Path (Target) */}
      <div className="w-full md:w-1/3 flex items-center gap-2">
        <SearchableSelect 
          options={options}
          value={item.xmlPath}
          onChange={(val) => onChange(item.id, 'xmlPath', val)}
          disabled={isIgnored}
          placeholder="-- Selecione ou pesquise --"
        />
        {item.isAutoMapped && (
            <Tooltip content="Mapeado automaticamente (Inteligência de nomes)">
                <div className="text-amber-500 bg-amber-50 p-1.5 rounded-full">
                    <Sparkles size={14} fill="currentColor" className="fill-amber-500/30" />
                </div>
            </Tooltip>
        )}
      </div>

      {/* Fixed Value (Dynamic Input) */}
      <div className="w-full md:w-1/4">
        {renderFixedValueInput()}
      </div>

      {/* Actions */}
      <div className="w-full md:w-auto ml-auto flex items-center justify-end gap-2">
        <Tooltip content={isIgnored ? "Reativar este campo" : "Ignorar este campo no script final"}>
          <label className={`flex items-center gap-2 cursor-pointer select-none text-sm p-2 rounded-md transition-colors ${isIgnored ? 'text-red-600 bg-red-50' : 'text-slate-400 hover:text-red-500 hover:bg-slate-100'}`}>
            <input
              type="checkbox"
              checked={isIgnored}
              onChange={(e) => onChange(item.id, 'isIgnored', e.target.checked)}
              className="hidden" // Hiding default checkbox to use the icon as trigger
            />
            <span className="md:hidden">Ignorar</span>
            <Ban size={18} />
          </label>
        </Tooltip>
      </div>
    </div>
  );
};