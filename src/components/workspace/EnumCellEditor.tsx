import React, { useState } from 'react';
import { CustomCellEditorProps, useGridCellEditor } from 'ag-grid-react';
import { EnumDropdown } from './EnumDropdown';

export interface EnumCellEditorParams {
  values: string[];
  isMultiSelect?: boolean;
  nullable?: boolean;
}

export const EnumCellEditor: React.FC<CustomCellEditorProps<any, any, any>> = (props) => {
  const editorParams = (props.colDef?.cellEditorParams || {}) as EnumCellEditorParams;
  const options = editorParams.values || [];
  const isMultiSelect = editorParams.isMultiSelect ?? false;
  const nullable = editorParams.nullable ?? true;

  const [currentValue, setCurrentValue] = useState<unknown>(props.value ?? props.initialValue);

  useGridCellEditor({
    getValue() {
      return currentValue;
    },
    isPopup() {
      return true;
    }
  } as any);

  const handleChange = (newVal: string | string[] | null) => {
    setCurrentValue(newVal);
    props.onValueChange(newVal);
    // For single select, stop editing right away on pick
    if (!isMultiSelect) {
      setTimeout(() => {
        props.stopEditing();
      }, 50);
    }
  };

  const handleClose = () => {
    props.stopEditing();
  };

  return (
    <div className="p-1">
      <EnumDropdown
        options={options}
        value={currentValue}
        isMultiSelect={isMultiSelect}
        nullable={nullable}
        onChange={handleChange}
        onClose={handleClose}
        autoFocus={true}
      />
    </div>
  );
};
