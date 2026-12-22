import React from 'react';

export type AppTab = 'tuner' | 'postcards' | 'archive';

interface BottomNavProps {
  activeTab: AppTab;
  clipBadgeCount: number;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: Array<{ id: AppTab; index: string; label: string; zh: string }> = [
  { id: 'tuner', index: '01', label: 'TUNER', zh: '调频' },
  { id: 'postcards', index: '02', label: 'POSTCARDS', zh: '明信片' },
  { id: 'archive', index: '03', label: 'ARCHIVE', zh: '录存箱' },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  clipBadgeCount,
  onSelectTab,
}) => {
  const activeIndex = NAV_ITEMS.findIndex((item) => item.id === activeTab);

  return (
    <nav
      aria-label="主界面导航"
      className="pb-safe relative shrink-0 border-t border-[#2C3136] bg-[#111315]"
    >
      {/* Ultra-thin industrial hairline ruler ticks along top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none flex h-[4px] w-full items-start justify-between px-2 opacity-50"
      >
        {Array.from({ length: 37 }, (_, i) => (
          <span
            key={i}
            className={`block w-[1px] ${
              i % 6 === 0 ? 'h-[4px] bg-[#868B90]' : 'h-[2px] bg-[#2C3136]'
            }`}
          />
        ))}
      </div>

      {/* Spring-sliding sodium-orange mechanical bar */}
      <div className="relative grid grid-cols-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/3 bg-[#E05A2B] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
        />

        {NAV_ITEMS.map((item) => {
          const isActive = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-[48px] flex-col items-center justify-center transition-colors focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                isActive ? 'text-[#D8D6D0]' : 'text-[#868B90]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-mono-tech text-[10.5px] font-semibold tracking-[0.14em] whitespace-nowrap">
                <span className={isActive ? 'text-[#E05A2B]' : 'text-[#52585E]'}>
                  {item.index}
                </span>
                <span>{item.label}</span>
                {item.id === 'archive' && clipBadgeCount > 0 && (
                  <span className="font-mono-tech text-[9px] text-[#E05A2B]">
                    [{clipBadgeCount}]
                  </span>
                )}
              </div>
              <span className="mt-0.5 text-[9.5px] tracking-[0.14em] opacity-75">
                {item.zh}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
