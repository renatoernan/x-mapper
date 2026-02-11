import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

interface Option {
  value: string;
  label: string;
  subLabel?: string;
}

interface SearchableSelectProps {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = "Selecione...",
  disabled = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Focus search input when opened
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
        searchInputRef.current.focus();
    }
  }, [isOpen]);

  // Filter options
  const filteredOptions = options.filter(opt => 
    opt.label.toLowerCase().includes(search.toLowerCase()) || 
    (opt.subLabel && opt.subLabel.toLowerCase().includes(search.toLowerCase()))
  );

  const selectedOption = options.find(o => o.value === value);

  if (disabled) {
    return (
      <div className="w-full p-2 border border-slate-200 rounded-md bg-slate-100 text-slate-400 text-sm truncate">
        {selectedOption ? selectedOption.label : placeholder}
      </div>
    );
  }

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className={`
          w-full flex items-center justify-between p-2 border rounded-md text-sm cursor-pointer bg-white transition-all
          ${isOpen ? 'border-brand-500 ring-1 ring-brand-200' : 'border-slate-300 hover:border-slate-400'}
        `}
      >
        <div className="flex flex-col overflow-hidden">
             <span className={`truncate ${!selectedOption ? 'text-slate-400' : 'text-slate-700'}`}>
               {selectedOption ? selectedOption.label : placeholder}
             </span>
        </div>
        
        <div className="flex items-center gap-1 flex-shrink-0">
            {selectedOption && (
                <div 
                    onClick={(e) => { e.stopPropagation(); onChange(''); }}
                    className="p-0.5 hover:bg-slate-100 rounded-full text-slate-400"
                    title="Limpar seleção"
                >
                    <X size={14} />
                </div>
            )}
            <ChevronDown size={16} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-xl flex flex-col max-h-72 animate-in fade-in zoom-in-95 duration-100">
          {/* Search Input */}
          <div className="p-2 border-b border-slate-100 sticky top-0 bg-white rounded-t-md z-10">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar campos XML..."
                className="w-full pl-8 pr-2 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 text-slate-700"
              />
            </div>
          </div>
          
          {/* List */}
          <div className="overflow-y-auto flex-1 scrollbar-thin">
            {filteredOptions.length === 0 ? (
              <div className="p-4 text-sm text-slate-400 text-center italic">Nenhum campo encontrado</div>
            ) : (
              filteredOptions.map(opt => (
                <div
                  key={opt.value}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                    setSearch("");
                  }}
                  className={`
                    px-3 py-2 text-sm cursor-pointer border-l-2 transition-colors
                    ${value === opt.value 
                        ? 'bg-brand-50 text-brand-900 border-brand-500 font-medium' 
                        : 'border-transparent text-slate-700 hover:bg-slate-50 hover:border-slate-300'}
                  `}
                >
                  <div className="truncate">{opt.label}</div>
                  {opt.subLabel && <div className="text-xs text-slate-400 truncate mt-0.5">{opt.subLabel}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};