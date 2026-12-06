import React, { useState } from 'react';
import {
  Copy,
  GripVertical,
  Maximize2,
  MoreVertical,
  Pencil,
  RotateCcw,
} from 'lucide-react';

export interface SelectableWidgetCardProps {
  id: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  gridSize?: string;
  title?: string;
  className?: string;
  onDuplicate?: (id: string) => void;
  onRename?: (id: string, nextTitle: string) => void;
  onToggleExpand?: (id: string) => void;
  onReset?: (id: string) => void;
  children: React.ReactNode;
}

export const SelectableWidgetCard: React.FC<SelectableWidgetCardProps> = ({
  id,
  selectedId,
  onSelect,
  gridSize = '8 × 5',
  title,
  className = '',
  onDuplicate,
  onRename,
  onToggleExpand,
  onReset,
  children,
}) => {
  const isSelected = selectedId === id;
  const [showMenu, setShowMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title ?? '');

  const commitRename = () => {
    if (onRename && draftTitle.trim()) {
      onRename(id, draftTitle.trim());
    }
    setEditing(false);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(id);
        }
      }}
      className={`group relative rounded-[8px] bg-[#19191E] text-left transition-colors outline-none ${
        isSelected
          ? 'border border-[#60A5FA] shadow-[0_0_0_1px_rgba(96,165,250,0.22)]'
          : 'border border-[#2A2A32] hover:border-[#3A3A46]'
      } ${className}`}
    >
      {isSelected && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-[6px] border border-[#3E3E4A] bg-[#1E1E24] px-1.5 py-0.5 text-[11px] text-[#E4E4EC] shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
        >
          <span className="px-1.5 font-mono text-[11px] font-medium tabular-nums text-[#E4E4EC] select-none">
            {gridSize}
          </span>
          <span className="h-3.5 w-px bg-[#343440]" />
          <button
            type="button"
            title="Drag tile"
            className="flex h-6 w-6 cursor-grab items-center justify-center rounded text-[#A0A0B0] hover:bg-[#2A2A34] hover:text-white"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Resize tile"
            onClick={() => onToggleExpand?.(id)}
            className="flex h-6 w-6 items-center justify-center rounded text-[#A0A0B0] hover:bg-[#2A2A34] hover:text-white"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Duplicate tile"
            onClick={() => onDuplicate?.(id)}
            className="flex h-6 w-6 items-center justify-center rounded text-[#A0A0B0] hover:bg-[#2A2A34] hover:text-white"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Edit title"
            onClick={() => {
              setDraftTitle(title ?? '');
              setEditing((prev) => !prev);
              setShowMenu(false);
            }}
            className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
              editing ? 'bg-[#3B82F6]/20 text-[#93C5FD]' : 'text-[#A0A0B0] hover:bg-[#2A2A34] hover:text-white'
            }`}
          >
            <Pencil className="h-3 w-3" />
          </button>
          <div className="relative">
            <button
              type="button"
              title="Tile options"
              onClick={() => setShowMenu((prev) => !prev)}
              className="flex h-6 w-6 items-center justify-center rounded text-[#A0A0B0] hover:bg-[#2A2A34] hover:text-white"
            >
              <MoreVertical className="h-3 w-3" />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-7 z-40 w-36 rounded-md border border-[#32323E] bg-[#1E1E24] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    onToggleExpand?.(id);
                    setShowMenu(false);
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-[11px] text-[#D0D0DC] hover:bg-[#2A2A35] hover:text-white"
                >
                  <Maximize2 className="h-3 w-3 text-[#60A5FA]" />
                  Toggle size
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDuplicate?.(id);
                    setShowMenu(false);
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-[11px] text-[#D0D0DC] hover:bg-[#2A2A35] hover:text-white"
                >
                  <Copy className="h-3 w-3 text-[#2DD4BF]" />
                  Duplicate widget
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReset?.(id);
                    setShowMenu(false);
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-[11px] text-[#D0D0DC] hover:bg-[#2A2A35] hover:text-white"
                >
                  <RotateCcw className="h-3 w-3 text-[#FACC15]" />
                  Reset view
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {isSelected && editing && title !== undefined && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-3 right-3 top-2.5 z-30 flex items-center gap-1.5 rounded border border-[#3E3E4A] bg-[#141418] px-2 py-1 shadow-lg"
        >
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="flex-1 bg-transparent text-[11px] text-white outline-none"
            autoFocus
          />
          <button
            type="button"
            onClick={commitRename}
            className="rounded bg-[#3B82F6] px-2 py-0.5 text-[10px] font-medium text-white hover:bg-[#2563EB]"
          >
            Save
          </button>
        </div>
      )}

      {children}
    </div>
  );
};
