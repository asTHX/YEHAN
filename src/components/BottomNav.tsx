import React from 'react';

export type AppTab = 'tuner' | 'grid' | 'postcards' | 'archive';

interface BottomNavProps {
  activeTab: AppTab;
  clipBadgeCount: number;
  clueCount?: number;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: Array<{ id: AppTab; index: string; label: string; zh: string }> = [
  { id: 'tuner', index: '01', label: 'TUNER', zh: '调频' },
  { id: 'grid', index: '02', label: 'GRID', zh: '城网' },
  { id: 'postcards', index: '03', label: 'CARDS', zh: '明信片' },
  { id: 'archive', index: '04', label: 'ARCHIVE', zh: '录存箱' },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  clipBadgeCount,
  clueCount = 0,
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
      <div className="relative grid grid-cols-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/4 bg-[#E05A2B] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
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
              data-testid={`nav-${item.id}`}
              className={`flex h-[48px] flex-col items-center justify-center px-0.5 transition-colors focus-visible:outline-1 focus-visible:outline-[#E05A2B] ${
                isActive ? 'text-[#D8D6D0]' : 'text-[#868B90]'
              }`}
            >
              <div className="flex items-center gap-1 font-mono-tech text-[9.5px] font-semibold tracking-[0.1em] whitespace-nowrap">
                <span className={isActive ? 'text-[#E05A2B]' : 'text-[#52585E]'}>
                  {item.index}
                </span>
                <span>{item.label}</span>
                {item.id === 'archive' && (clueCount > 0 || clipBadgeCount > 0) && (
                  <span className="font-mono-tech text-[8.5px] text-[#E05A2B]">
                    [{clueCount > 0 ? `${clueCount}/5` : clipBadgeCount}]
                  </span>
                )}
              </div>
              <span className="mt-0.5 text-[9.5px] tracking-[0.12em] opacity-80">
                {item.zh}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
