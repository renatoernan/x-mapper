import { SqlColumn, TableSchema, XmlStructure } from '../types';

// --- SQL Parsing Logic ---

export const parseSqlCreate = (sql: string): TableSchema | null => {
  try {
    // 1. Clean comments (both -- and /* */) to avoid parsing issues
    const cleanSql = sql
      .replace(/--.*$/gm, '') // Remove single line comments
      .replace(/\/\*[\s\S]*?\*\//g, ''); // Remove multi-line comments

    // 2. Extract table name
    const tableNameMatch = cleanSql.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[\`"\[]?\w+[\`"\]]?\.)?[\`"\[]?(\w+)[\`"\]]?/i);
    const tableName = tableNameMatch ? tableNameMatch[1] : 'UnknownTable';

    // 3. Extract the content inside the parentheses (...)
    // We look for the first opening parenthesis and the last closing one roughly
    const firstParen = cleanSql.indexOf('(');
    const lastParen = cleanSql.lastIndexOf(')');
    
    if (firstParen === -1 || lastParen === -1 || lastParen <= firstParen) return null;

    const innerContent = cleanSql.substring(firstParen + 1, lastParen);
    
    // 4. Split by comma, respecting parentheses (e.g., DECIMAL(10,2))
    const lines = innerContent.split(/,(?![^(]*\))/);

    const columns: SqlColumn[] = [];

    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) return;

      // Skip constraints defined on their own lines
      const upper = trimmed.toUpperCase();
      if (
        upper.startsWith('PRIMARY KEY') || 
        upper.startsWith('CONSTRAINT') || 
        upper.startsWith('INDEX') || 
        upper.startsWith('KEY') || 
        upper.startsWith('FOREIGN KEY') || 
        upper.startsWith('UNIQUE')
      ) {
        return;
      }

      // Regex to match "ColumnName DataType ..."
      // Handles: [Name], "Name", Name
      // Handles Types: [int], varchar(50), decimal(10, 2), [nvarchar](max)
      // Group 1: Name
      // Group 2: Type (greedy until space or end)
      const colMatch = trimmed.match(/^[\`"\[]?(\w+)[\`"\]]?\s+([a-zA-Z0-9_\[\]]+(?:\([^)]+\))?)/);
      
      if (colMatch) {
        columns.push({
          name: colMatch[1],
          type: colMatch[2]
        });
      }
    });

    return { tableName, columns };
  } catch (e) {
    console.error("SQL Parse Error", e);
    return null;
  }
};

// --- XML Parsing Logic (Browser Native DOMParser) ---

export const parseXmlFile = async (file: File): Promise<XmlStructure> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(text, "text/xml");
        
        const paths: Set<string> = new Set();
        const sampleValues: Record<string, string> = {};

        // Recursive traversal to build XPaths
        const traverse = (node: Node, currentPath: string) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const newPath = currentPath ? `${currentPath}/${node.nodeName}` : node.nodeName;
            
            // Check children
            let hasTextOnly = true;
            let textVal = "";
            let hasElementChildren = false;
            
            for(let i=0; i<node.childNodes.length; i++) {
              const child = node.childNodes[i];
              if (child.nodeType === Node.ELEMENT_NODE) {
                hasElementChildren = true;
                hasTextOnly = false;
                traverse(child, newPath);
              } else if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
                textVal += child.nodeValue?.trim() || "";
              }
            }

            // If it's a leaf node (no element children) and has content, allow mapping
            if (!hasElementChildren && textVal.length > 0) {
              paths.add(newPath);
              if (!sampleValues[newPath]) {
                sampleValues[newPath] = textVal; // Keep first found value as sample
              }
            }
          }
        };

        // Start traversal from root
        if (xmlDoc.documentElement) {
          traverse(xmlDoc.documentElement, "");
        }

        resolve({
          paths: Array.from(paths), // Preserves document order (depth-first traversal)
          sampleValues,
          parsedObject: text 
        });

      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

export const readTextFromFile = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
};

// --- Generation Logic ---

export const generateInsertScript = (
  tableName: string, 
  mappings: import('../types').MappingItem[], 
  xmlDocString: string,
  duplicityKeyColumn?: string
): string => {
  // Parse XML again to extract values based on paths
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlDocString, "text/xml");

  const columns: string[] = [];
  const values: string[] = [];
  
  let checkKeyVal = "";
  let checkKeyName = "";

  mappings.forEach(map => {
    if (map.isIgnored) return;

    columns.push(map.sqlColumn);

    let val = "NULL";

    if (map.defaultValue) {
      val = `'${map.defaultValue.replace(/'/g, "''")}'`; // Escape single quotes
    } else if (map.xmlPath) {
      try {
        const parts = map.xmlPath.split('/');
        let currentNode: Node | null = doc.documentElement;
        
        // Handle if path starts with root name
        if (parts[0] === currentNode.nodeName) {
            parts.shift();
        }

        for (const part of parts) {
            if (!currentNode) break;
            let found = false;
            // Find child with matching tag name
            for(let i=0; i < currentNode.childNodes.length; i++) {
                if (currentNode.childNodes[i].nodeName === part) {
                    currentNode = currentNode.childNodes[i];
                    found = true;
                    break;
                }
            }
            if (!found) currentNode = null;
        }

        if (currentNode && currentNode.textContent) {
            const txt = currentNode.textContent.trim();
            // Basic type inference for SQL quoting
            const lowerType = map.sqlType.toLowerCase();
            const isNumber = 
                lowerType.includes('int') || 
                lowerType.includes('decimal') || 
                lowerType.includes('numeric') ||
                lowerType.includes('float') ||
                lowerType.includes('double') ||
                lowerType.includes('money') ||
                lowerType.includes('bit'); // bit is often 0 or 1
            
            if (isNumber && !isNaN(Number(txt)) && txt !== "") {
                val = txt;
            } else {
                val = `'${txt.replace(/'/g, "''")}'`;
            }
        }
      } catch (e) {
        console.warn(`Could not extract value for ${map.xmlPath}`, e);
      }
    }

    values.push(val);

    // Capture value for Duplicity Key if this column matches
    if (duplicityKeyColumn && map.sqlColumn === duplicityKeyColumn) {
        checkKeyName = map.sqlColumn;
        checkKeyVal = val;
    }
  });

  const insertStmt = `INSERT INTO ${tableName} (${columns.join(', ')})\nVALUES (${values.join(', ')});`;

  // Apply conditional logic if key is present and value is found (not NULL)
  if (duplicityKeyColumn && checkKeyName && checkKeyVal && checkKeyVal !== "NULL") {
      return `IF NOT EXISTS (SELECT 1 FROM ${tableName} WHERE ${checkKeyName} = ${checkKeyVal})
BEGIN
    ${insertStmt}
END`;
  }

  return insertStmt;
};