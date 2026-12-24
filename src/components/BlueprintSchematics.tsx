import React from 'react';
import { NodeId, NODE_LORE, TimeLayer, CLUE_CODE_TO_ID } from '../data/lore';
import { ClueId } from '../data/clues';

interface BlueprintSchematicProps {
  nodeId: NodeId;
  timeLayer: TimeLayer;
  discoveredClues: ClueId[];
  onDiscoverClue: (clueId: ClueId, sourceLabel: string) => void;
}

/**
 * Pure-SVG cyanotype technical engineering drawings for all 6 northern industrial landmarks.
 * Zero external images; crisp technical drafting lines, title blocks, clickable clue hotspots,
 * and 2006 red-pencil annotations when viewing in ARCHIVE time layer.
 */
export const BlueprintSchematic: React.FC<BlueprintSchematicProps> = ({
  nodeId,
  timeLayer,
  discoveredClues,
  onDiscoverClue,
}) => {
  const lore = NODE_LORE[nodeId];
  const isArchive = timeLayer === 'ARCHIVE';
  const clueId = lore.clueCode ? CLUE_CODE_TO_ID[lore.clueCode] : undefined;
  const clueFound = clueId ? discoveredClues.includes(clueId) : false;

  const triggerNodeClue = () => {
    if (!clueId || !lore.clueCode) return;
    onDiscoverClue(clueId, `${lore.id} 蓝晒简图角标 · ${lore.clueCode}`);
  };

  return (
    <div className="paper-blueprint relative overflow-hidden border border-[#3d6b91] p-2.5 shadow-[inset_0_0_24px_rgba(4,16,28,0.65)]">
      {/* Top technical drawing header */}
      <div className="mb-1.5 flex items-center justify-between border-b border-[#7fb0d9]/35 pb-1 font-mono-tech text-[8.5px] tracking-[0.12em] text-[#b8d8f2]">
        <span>{lore.blueprintDrawingNo}</span>
        <span className="truncate pl-2 text-[#e4f0fa]">{lore.blueprintTitle}</span>
      </div>

      {/* Pure mathematical SVG architectural schematic */}
      <svg
        viewBox="0 0 320 128"
        className="block w-full"
        aria-label={`${lore.name} 蓝晒工程简图`}
      >
        {/* Framing border & corner crosshairs */}
        <rect x="2" y="2" width="316" height="124" fill="none" stroke="#9ac6ea" strokeOpacity="0.45" strokeWidth="0.8" />
        <line x1="2" y1="104" x2="318" y2="104" stroke="#9ac6ea" strokeOpacity="0.3" strokeWidth="0.6" />

        {nodeId === 'NODE-01' && (
          <g stroke="#e4f0fa" fill="none" strokeWidth="1">
            {/* Six-story precast concrete roof slab */}
            <rect x="24" y="64" width="186" height="28" strokeDasharray="3 2" strokeOpacity="0.85" />
            <line x1="86" y1="64" x2="86" y2="92" strokeOpacity="0.5" />
            <line x1="148" y1="64" x2="148" y2="92" strokeOpacity="0.5" />
            {/* Panel 0094 highlighted concrete bay */}
            <rect x="86" y="64" width="62" height="28" fill="#e4f0fa" fillOpacity="0.08" stroke="#ffffff" strokeWidth="1.3" />
            <text x="117" y="81" textAnchor="middle" fill="#ffffff" fontSize="8" fontFamily="IBM Plex Mono, monospace" stroke="none">
              PANEL 0094
            </text>
            {/* Private shortwave relay box & rooftop Yagi mast */}
            <line x1="117" y1="64" x2="117" y2="18" strokeWidth="1.4" />
            <line x1="94" y1="26" x2="140" y2="26" strokeWidth="1.1" />
            <line x1="102" y1="36" x2="132" y2="36" strokeWidth="1.1" />
            <rect x="106" y="48" width="22" height="12" fill="#133552" stroke="#f0956b" strokeWidth="1.2" />
            <text x="160" y="34" fill="#b8d8f2" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              94.0 MHz RELAY TX
            </text>
            <text x="160" y="45" fill="#9ac6ea" fontSize="6.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
              ELEV +22.4M // 02:17 TIMER
            </text>
            {isArchive && (
              <g stroke="#f06e4a" fill="#f06e4a">
                <ellipse cx="117" cy="54" rx="18" ry="11" fill="none" strokeWidth="1.2" strokeDasharray="2 1" />
                <text x="155" y="59" fontSize="7" fontStyle="italic" stroke="none">
                  ← 备用中继线压墙皮里
                </text>
              </g>
            )}
          </g>
        )}

        {nodeId === 'NODE-02' && (
          <g stroke="#e4f0fa" fill="none" strokeWidth="1">
            {/* Twin hyperbolic cooling towers */}
            <path d="M26,90 Q36,56 32,24 L62,24 Q58,56 68,90 Z" strokeOpacity="0.7" />
            <path d="M76,90 Q84,62 80,34 L106,34 Q102,62 110,90 Z" strokeOpacity="0.55" />
            {/* Underground #2 Return Heating Pipe */}
            <line x1="110" y1="74" x2="292" y2="74" strokeWidth="2.2" />
            <line x1="110" y1="80" x2="292" y2="80" strokeWidth="1.1" strokeOpacity="0.65" />
            {/* Underground Valve Chamber 0407 */}
            <rect x="176" y="54" width="54" height="40" strokeDasharray="3 2" fill="#e4f0fa" fillOpacity="0.06" />
            <circle cx="203" cy="74" r="9" stroke="#f0956b" strokeWidth="1.3" />
            <line x1="197" y1="68" x2="209" y2="80" stroke="#f0956b" strokeWidth="1" />
            <line x1="209" y1="68" x2="197" y2="80" stroke="#f0956b" strokeWidth="1" />
            <text x="203" y="48" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
              VALVE ROOM 0407
            </text>
            <text x="122" y="68" fill="#b8d8f2" fontSize="6.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
              #2 RETURN · LIMIT 0.420 MPa
            </text>
            {isArchive && (
              <g stroke="#f06e4a" fill="#f06e4a">
                <circle cx="203" cy="74" r="15" fill="none" strokeWidth="1.2" />
                <text x="236" y="64" fontSize="7" fontStyle="italic" stroke="none">
                  0407 冻死手轮
                </text>
                <text x="236" y="74" fontSize="7" fontStyle="italic" stroke="none">
                  红线 0.420!
                </text>
              </g>
            )}
          </g>
        )}

        {nodeId === 'NODE-03' && (
          <g stroke="#e4f0fa" fill="none" strokeWidth="1">
            {/* Steel truss pedestrian overpass elevation */}
            <line x1="20" y1="64" x2="300" y2="64" strokeWidth="1.5" />
            <line x1="20" y1="42" x2="300" y2="42" strokeWidth="1.1" />
            {Array.from({ length: 10 }, (_, i) => {
              const x = 32 + i * 26;
              return (
                <g key={i} strokeOpacity="0.72">
                  <line x1={x} y1="42" x2={x} y2="64" />
                  <line x1={x} y1="64" x2={x + 26} y2="42" />
                </g>
              );
            })}
            {/* Piers & 8 tracks underneath */}
            <rect x="52" y="64" width="10" height="32" fill="#e4f0fa" fillOpacity="0.1" />
            <rect x="252" y="64" width="10" height="32" fill="#e4f0fa" fillOpacity="0.1" />
            {Array.from({ length: 6 }, (_, i) => (
              <line
                key={i}
                x1={84 + i * 28}
                y1="96"
                x2={94 + i * 28}
                y2="82"
                stroke="#9ac6ea"
                strokeOpacity="0.6"
              />
            ))}
            <text x="160" y="30" textAnchor="middle" fill="#b8d8f2" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              WEST OVERPASS // SPAN 48M · WIND SCREEN
            </text>
            {isArchive && (
              <text x="86" y="21" fill="#f06e4a" fontSize="7" fontStyle="italic" stroke="none">
                1999 送小林过桥，回头看东边烟囱
              </text>
            )}
          </g>
        )}

        {nodeId === 'NODE-04' && (
          <g stroke="#e4f0fa" fill="none" strokeWidth="1">
            {/* Building 3 Unit 3 panel grid & cast-iron vertical heating riser */}
            <rect x="36" y="20" width="152" height="74" strokeWidth="1.2" />
            {[0, 1, 2].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={46 + c * 34}
                  y={28 + r * 20}
                  width="22"
                  height="12"
                  fill={r === 1 && c === 2 ? '#f0956b' : 'none'}
                  fillOpacity={r === 1 && c === 2 ? 0.25 : 0}
                  strokeOpacity="0.65"
                />
              ))
            )}
            {/* Cast-iron heating riser pipe */}
            <line x1="216" y1="20" x2="216" y2="94" stroke="#f0956b" strokeWidth="2.2" />
            <circle cx="216" cy="76" r="7" stroke="#f06e4a" strokeDasharray="2 1" />
            <text x="230" y="42" fill="#e4f0fa" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              UNIT-3 RISER
            </text>
            <text x="230" y="54" fill="#f0956b" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              FRACTURE: 1997-11-19
            </text>
            {isArchive && (
              <text x="228" y="79" fill="#f06e4a" fontSize="7" fontStyle="italic" stroke="none">
                ← 1119 漫半尺水
              </text>
            )}
          </g>
        )}

        {nodeId === 'NODE-05' && (
          <g stroke="#e4f0fa" fill="none" strokeWidth="1">
            {/* Storeroom shelf racks + bottom bin 4073 */}
            <rect x="30" y="22" width="144" height="72" strokeWidth="1.2" />
            <line x1="30" y1="46" x2="174" y2="46" strokeOpacity="0.6" />
            <line x1="30" y1="70" x2="174" y2="70" strokeOpacity="0.6" />
            <line x1="78" y1="22" x2="78" y2="94" strokeOpacity="0.6" />
            <line x1="126" y1="22" x2="126" y2="94" strokeOpacity="0.6" />
            {/* Highlighted bottom bin 4073 */}
            <rect x="128" y="72" width="44" height="20" fill="#f0956b" fillOpacity="0.22" stroke="#f0956b" strokeWidth="1.4" />
            <text x="150" y="85" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
              BIN 4073
            </text>
            <text x="190" y="38" fill="#b8d8f2" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              PRINT FACTORY STORE
            </text>
            <text x="190" y="51" fill="#9ac6ea" fontSize="6.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
              OIL-RESISTANT GASKET x2
            </text>
            {isArchive && (
              <text x="190" y="84" fill="#f06e4a" fontSize="7" fontStyle="italic" stroke="none">
                ← 4073 最底格耐油垫片
              </text>
            )}
          </g>
        )}

        {nodeId === 'NODE-06' && (
          <g stroke="#e4f0fa" fill="none" strokeWidth="1">
            {/* Marshaling yard hump & 4 sidings */}
            <line x1="16" y1="56" x2="110" y2="56" strokeWidth="1.6" />
            <line x1="110" y1="56" x2="296" y2="28" strokeOpacity="0.65" />
            <line x1="110" y1="56" x2="296" y2="48" strokeOpacity="0.8" />
            <line x1="110" y1="56" x2="296" y2="68" strokeOpacity="0.8" />
            <line x1="110" y1="56" x2="296" y2="88" stroke="#f0956b" strokeWidth="1.5" />
            {/* Train 0407 parked on track 4 */}
            <rect x="194" y="76" width="54" height="10" fill="#f0956b" fillOpacity="0.2" stroke="#f0956b" />
            <text x="221" y="70" textAnchor="middle" fill="#ffffff" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              TRK-04 // 0407 SLOW
            </text>
            <text x="24" y="34" fill="#b8d8f2" fontSize="7" fontFamily="IBM Plex Mono, monospace" stroke="none">
              SOUTH HUMP #3 · SWITCH TOWER
            </text>
            {isArchive && (
              <text x="24" y="88" fill="#f06e4a" fontSize="7" fontStyle="italic" stroke="none">
                去南方的硬座总在半夜发车
              </text>
            )}
          </g>
        )}

        {/* Bottom engineering title block */}
        <text x="8" y="118" fill="#b8d8f2" fontSize="6.8" fontFamily="IBM Plex Mono, monospace">
          SCALE 1:200 · NORTH INDUSTRIAL BASIN
        </text>
        <text x="312" y="118" textAnchor="end" fill="#e4f0fa" fontSize="6.8" fontFamily="IBM Plex Mono, monospace">
          {lore.id} // {lore.clueCode ? `REF:${lore.clueCode}` : 'SURVEY'}
        </text>
      </svg>

      {/* Clickable Blueprint Corner Clue Stamp (when this landmark holds a clue) */}
      {lore.clueCode && clueId && (
        <div className="mt-2 flex items-center justify-between border-t border-[#7fb0d9]/30 pt-2">
          <span className="font-mono-tech text-[9px] text-[#b8d8f2]">
            蓝图角标编号：{lore.clueCode}
          </span>
          <button
            type="button"
            data-testid={`blueprint-clue-${lore.clueCode}`}
            onClick={triggerNodeClue}
            className={`min-h-[36px] border px-2.5 font-mono-tech text-[9.5px] font-semibold transition-colors ${
              clueFound
                ? 'border-[#e4f0fa]/60 bg-[#e4f0fa]/15 text-[#ffffff]'
                : 'border-[#f0956b] bg-[#E05A2B] text-[#111315] active:bg-[#f0956b]'
            }`}
          >
            {clueFound ? `已核验入卷 · ${lore.clueCode}` : `核验角标 ${lore.clueCode}`}
          </button>
        </div>
      )}
    </div>
  );
};
