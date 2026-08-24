import { useState } from 'react';
import type { FurnitureCatalogItem, FurnitureInstance, WallInstance } from '../lib/types';

interface Props {
  furniture: FurnitureInstance[];
  walls?: WallInstance[];
  catalog: FurnitureCatalogItem[];
  selectedId: string | null;
  selectedWallId: string | null;
  onSelect: (id: string | null) => void;
  onSelectWall: (id: string | null) => void;
  onBringToFront: (id: string) => void;
  onBringForward: (id: string) => void;
  onSendBackward: (id: string) => void;
  onSendToBack: (id: string) => void;
  onDeleteFurniture: (id: string) => void;
  onDeleteWall: (id: string) => void;
  onAddWall: () => void;
  isOpen: boolean;
  onToggle: () => void;
}

type Tab = 'furniture' | 'walls';

export default function FurnitureLayerSidebar({
  furniture,
  walls = [],
  catalog,
  selectedId,
  selectedWallId,
  onSelect,
  onSelectWall,
  onBringToFront,
  onBringForward,
  onSendBackward,
  onSendToBack,
  onDeleteFurniture,
  onDeleteWall,
  onAddWall,
  isOpen,
  onToggle,
}: Props) {
  const [tab, setTab] = useState<Tab>('furniture');
  const catalogByType = new Map(catalog.map((c) => [c.type, c]));

  const reversedFurniture = [...furniture].map((item, originalIndex) => ({
    item,
    originalIndex,
  })).reverse();

  return (
    <aside
      className={`relative flex flex-col border-l border-stone-200 bg-paper transition-all duration-200 ease-in-out shrink-0 ${
        isOpen ? 'w-72 sm:w-80' : 'w-0 overflow-hidden border-l-0'
      }`}
      aria-label="Objects and Layers"
    >
      {isOpen && (
        <div className="flex h-full min-h-0 flex-col">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Objects & Layers
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onAddWall}
                title="Add Partition Wall"
                className="flex items-center gap-1 rounded-md bg-stone-100 px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-terracotta hover:text-white transition-colors"
              >
                + Add Wall
              </button>
              <button
                onClick={onToggle}
                title="Close sidebar"
                aria-label="Close sidebar"
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-ink transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>

          {/* Tab Switcher: Furniture vs Walls */}
          <div className="flex border-b border-stone-200 bg-stone-50/70 p-1">
            <button
              type="button"
              onClick={() => setTab('furniture')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                tab === 'furniture'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-stone-500 hover:text-ink'
              }`}
            >
              Furniture ({furniture.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('walls')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors ${
                tab === 'walls'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-stone-500 hover:text-ink'
              }`}
            >
              Walls ({walls.length})
            </button>
          </div>

          {/* Tab 1: Furniture Layers List */}
          {tab === 'furniture' && (
            <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-1.5">
              {furniture.length === 0 ? (
                <div className="py-12 px-4 text-center">
                  <p className="text-xs font-bold text-stone-600">No furniture placed</p>
                  <p className="mt-1 text-[11px] text-stone-400">
                    Select items from the catalog on the left to place them into the ruum.
                  </p>
                </div>
              ) : (
                reversedFurniture.map(({ item, originalIndex }) => {
                  const catalogItem = catalogByType.get(item.type);
                  const label = catalogItem?.label ?? item.type;
                  const isSelected = item.id === selectedId;
                  const isTop = originalIndex === furniture.length - 1;
                  const isBottom = originalIndex === 0;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        onSelectWall(null);
                        onSelect(item.id);
                      }}
                      className={`group relative flex flex-col rounded-xl border p-2.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-terracotta bg-terracotta/5 shadow-xs'
                          : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        {/* Color Preview & Name */}
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className="h-6 w-6 shrink-0 rounded-md border border-black/10 shadow-2xs"
                            style={{ backgroundColor: item.color ?? catalogItem?.color ?? '#8c8178' }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs font-bold truncate ${isSelected ? 'text-terracotta' : 'text-ink'}`}>
                              {label}
                            </p>
                            <p className="text-[10px] text-stone-400">
                              Layer {originalIndex + 1} · {item.rotation}°
                            </p>
                          </div>
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteFurniture(item.id);
                          }}
                          title="Delete furniture"
                          aria-label="Delete furniture"
                          className="opacity-0 group-hover:opacity-100 p-1 text-stone-400 hover:text-red-600 transition-opacity"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                          </svg>
                        </button>
                      </div>

                      {/* Layer Controls */}
                      <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-1.5 text-[10px]">
                        <span className="text-stone-400 font-medium">Order:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isTop}
                            onClick={(e) => {
                              e.stopPropagation();
                              onBringToFront(item.id);
                            }}
                            title="Bring to Top"
                            className="rounded bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-30"
                          >
                            Top
                          </button>
                          <button
                            type="button"
                            disabled={isTop}
                            onClick={(e) => {
                              e.stopPropagation();
                              onBringForward(item.id);
                            }}
                            title="Bring Forward"
                            className="rounded bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-30"
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            disabled={isBottom}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSendBackward(item.id);
                            }}
                            title="Send Backward"
                            className="rounded bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-30"
                          >
                            Down
                          </button>
                          <button
                            type="button"
                            disabled={isBottom}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSendToBack(item.id);
                            }}
                            title="Send to Bottom"
                            className="rounded bg-stone-100 px-1.5 py-0.5 font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-30"
                          >
                            Bottom
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Tab 2: Partition Walls List */}
          {tab === 'walls' && (
            <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-1.5">
              {walls.length === 0 ? (
                <div className="py-12 px-4 text-center">
                  <p className="text-xs font-bold text-stone-600">No partition walls</p>
                  <p className="mt-1 text-[11px] text-stone-400">
                    Add walls to partition your ruum into sub-areas like bathrooms, closets, or offices.
                  </p>
                  <button
                    type="button"
                    onClick={onAddWall}
                    className="mt-4 inline-flex items-center gap-1 rounded-full bg-terracotta px-4 py-1.5 text-xs font-bold text-white hover:bg-terracotta/90"
                  >
                    + Add First Wall
                  </button>
                </div>
              ) : (
                walls.map((wall, index) => {
                  const isSelected = wall.id === selectedWallId;

                  return (
                    <div
                      key={wall.id}
                      onClick={() => {
                        onSelect(null);
                        onSelectWall(wall.id);
                      }}
                      className={`group relative flex items-center justify-between rounded-xl border p-3 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-terracotta bg-terracotta/5 shadow-xs'
                          : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className="h-6 w-3 rounded-xs border border-stone-400 bg-stone-700 shadow-2xs" />
                        <div>
                          <p className={`text-xs font-bold ${isSelected ? 'text-terracotta' : 'text-ink'}`}>
                            Wall Partition #{index + 1}
                          </p>
                          <p className="text-[10px] text-stone-400">
                            Length: {Math.round(wall.length)} cm · {wall.rotation}°
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteWall(wall.id);
                        }}
                        title="Delete wall"
                        aria-label="Delete wall"
                        className="p-1 text-stone-400 hover:text-red-600 transition-colors"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
