import type { ColumnInfo } from '../types/schema.types';

export interface TypeValidationResult {
  valid: boolean;
  value?: unknown;
  error?: string;
}

/**
 * Checks if a column is an enum type or boolean (which acts as a 2-value enum).
 */
export function isEnumType(col?: ColumnInfo): boolean {
  if (!col) return false;
  const dt = col.dataType.toLowerCase();
  const isBool = dt === 'boolean' || dt === 'bool';
  const hasEnumValues = Array.isArray(col.enumValues) && col.enumValues.length > 0;
  return isBool || hasEnumValues;
}

/**
 * Checks if a column represents an array, set, or multi-value type.
 */
export function isMultiSelectType(col?: ColumnInfo): boolean {
  if (!col) return false;
  if (col.isArray) return true;
  const dt = col.dataType.toLowerCase();
  return (
    dt.includes('array') ||
    dt.endsWith('[]') ||
    dt.startsWith('_') ||
    dt === 'set'
  );
}

/**
 * Validates and coerces user input against column schema definition.
 */
export function validateAndCoerceValue(
  rawInput: unknown,
  col?: ColumnInfo
): TypeValidationResult {
  if (!col) {
    return { valid: true, value: rawInput };
  }

  const dt = col.dataType.toLowerCase();
  const isNullable = col.nullable !== false;

  // 1. Handle Null / Undefined / Empty String
  if (rawInput === null || rawInput === undefined || (typeof rawInput === 'string' && rawInput.trim() === '')) {
    const isTextType =
      dt.includes('char') ||
      dt.includes('text') ||
      dt.includes('string') ||
      dt.includes('clob');

    // If text type and input was explicitly an empty string, allow it even if not nullable
    if (typeof rawInput === 'string' && rawInput === '' && isTextType) {
      return { valid: true, value: '' };
    }

    if (isNullable) {
      return { valid: true, value: null };
    } else {
      return {
        valid: false,
        error: `Field "${col.name}" is required and cannot be null or empty.`
      };
    }
  }

  // 2. Handle Multi-Select / Array Types
  if (isMultiSelectType(col)) {
    let items: string[] = [];
    if (Array.isArray(rawInput)) {
      items = rawInput.map(String);
    } else if (typeof rawInput === 'string') {
      const trimmed = rawInput.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        // PostgreSQL array string format: {val1,val2}
        const inner = trimmed.slice(1, -1).trim();
        items = inner.length > 0 ? inner.split(',').map((s) => s.replace(/^["']|["']$/g, '').trim()) : [];
      } else if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        // JSON array format
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            items = parsed.map(String);
          }
        } catch {
          return { valid: false, error: `Invalid array format for "${col.name}".` };
        }
      } else {
        // Comma separated list
        items = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }

    // If column has enum options, validate each item
    if (col.enumValues && col.enumValues.length > 0) {
      const allowed = new Set(col.enumValues.map((e) => String(e)));
      for (const item of items) {
        if (!allowed.has(item)) {
          return {
            valid: false,
            error: `Invalid option "${item}" in "${col.name}". Allowed values: [${col.enumValues.join(', ')}]`
          };
        }
      }
    }

    return { valid: true, value: items };
  }

  // 3. Handle Boolean
  const isBool = dt === 'boolean' || dt === 'bool';
  if (isBool) {
    if (typeof rawInput === 'boolean') {
      return { valid: true, value: rawInput };
    }
    const str = String(rawInput).trim().toLowerCase();
    if (str === 'true' || str === 't' || str === '1' || str === 'yes') {
      return { valid: true, value: true };
    }
    if (str === 'false' || str === 'f' || str === '0' || str === 'no') {
      return { valid: true, value: false };
    }
    return {
      valid: false,
      error: `Field "${col.name}" must be a boolean (true or false). Received: "${rawInput}".`
    };
  }

  // 4. Handle Enums (Single Select)
  if (col.enumValues && col.enumValues.length > 0) {
    const strVal = String(rawInput).trim();
    const matched = col.enumValues.find((e) => e === strVal || e.toLowerCase() === strVal.toLowerCase());
    if (!matched) {
      return {
        valid: false,
        error: `Invalid value "${strVal}" for "${col.name}". Allowed values: [${col.enumValues.join(', ')}]`
      };
    }
    return { valid: true, value: matched };
  }

  // 5. Handle Integers
  const isInteger =
    dt === 'int' ||
    dt === 'integer' ||
    dt === 'int2' ||
    dt === 'int4' ||
    dt === 'int8' ||
    dt === 'smallint' ||
    dt === 'bigint' ||
    dt === 'serial' ||
    dt === 'bigserial' ||
    dt === 'smallserial' ||
    dt.includes('int');

  if (isInteger && !dt.includes('point')) {
    if (typeof rawInput === 'number') {
      if (Number.isInteger(rawInput)) {
        return { valid: true, value: rawInput };
      }
      return {
        valid: false,
        error: `Field "${col.name}" must be an integer, but got decimal number ${rawInput}.`
      };
    }

    const str = String(rawInput).trim();
    if (!/^-?\d+$/.test(str)) {
      return {
        valid: false,
        error: `Field "${col.name}" must be a valid integer (e.g. 42, -5). Received: "${str}".`
      };
    }
    const num = Number(str);
    if (!Number.isSafeInteger(num)) {
      // BigInt safe fallback: return string for very large int8
      return { valid: true, value: str };
    }
    return { valid: true, value: num };
  }

  // 6. Handle Floats / Numerics / Decimals
  const isFloat =
    dt === 'numeric' ||
    dt === 'decimal' ||
    dt === 'real' ||
    dt === 'float' ||
    dt === 'float4' ||
    dt === 'float8' ||
    dt === 'double' ||
    dt === 'double precision' ||
    dt === 'money';

  if (isFloat) {
    if (typeof rawInput === 'number') {
      if (Number.isFinite(rawInput)) {
        return { valid: true, value: rawInput };
      }
      return {
        valid: false,
        error: `Field "${col.name}" must be a finite numeric value.`
      };
    }

    const str = String(rawInput).trim().replace(/^\$/, ''); // allow $ prefix for money
    if (str === '' || isNaN(Number(str))) {
      return {
        valid: false,
        error: `Field "${col.name}" must be a valid number (e.g. 3.14, -0.5). Received: "${str}".`
      };
    }
    return { valid: true, value: Number(str) };
  }

  // 7. Handle JSON / JSONB
  const isJson = dt === 'json' || dt === 'jsonb';
  if (isJson) {
    if (typeof rawInput === 'object') {
      return { valid: true, value: rawInput };
    }
    const str = String(rawInput).trim();
    try {
      const parsed = JSON.parse(str);
      return { valid: true, value: parsed };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        valid: false,
        error: `Invalid JSON syntax for "${col.name}": ${msg}`
      };
    }
  }

  // 8. Handle UUID
  const isUuid = dt === 'uuid';
  if (isUuid) {
    const str = String(rawInput).trim();
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(str)) {
      return {
        valid: false,
        error: `Field "${col.name}" must be a valid UUID (e.g. a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11). Received: "${str}".`
      };
    }
    return { valid: true, value: str.toLowerCase() };
  }

  // 9. Handle Date / Timestamp / Time
  const isDate =
    dt === 'date' ||
    dt === 'timestamp' ||
    dt === 'timestamptz' ||
    dt === 'time' ||
    dt === 'timetz';

  if (isDate) {
    const str = String(rawInput).trim();
    if (dt.includes('time') && !dt.includes('timestamp')) {
      // Time format HH:MM or HH:MM:SS
      if (!/^\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?/.test(str)) {
        return {
          valid: false,
          error: `Field "${col.name}" must be a valid time format (HH:MM:SS). Received: "${str}".`
        };
      }
      return { valid: true, value: str };
    }

    // Date or Timestamp
    const parsedDate = new Date(str);
    if (isNaN(parsedDate.getTime())) {
      return {
        valid: false,
        error: `Field "${col.name}" must be a valid date/time (e.g. 2026-11-15 14:30:00). Received: "${str}".`
      };
    }
    return { valid: true, value: str };
  }

  // Default: Text / String / Other
  return { valid: true, value: String(rawInput) };
}
