export interface SqlColumn {
  name: string;
  type: string;
}

export interface TableSchema {
  tableName: string;
  columns: SqlColumn[];
}

export interface MappingItem {
  id: string;
  sqlColumn: string;
  sqlType: string;
  xmlPath: string; // The XPath or dot-notation path
  defaultValue: string; // For fixed values
  isIgnored: boolean;
  isAutoMapped?: boolean; // Indicates if the mapping was suggested automatically
}

export interface XmlStructure {
  paths: string[];
  sampleValues: Record<string, string>; // path -> value sample
  parsedObject: any; // Full parsed structure
}

export interface Template {
  name: string;
  mappings: MappingItem[];
  tableName: string;
  duplicityKeyColumn?: string; // New field for duplicity check
}