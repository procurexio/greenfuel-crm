export function BrandPanel() {
  return (
    <div className="relative overflow-hidden bg-[#123c2c] px-6 py-7 text-white md:p-10 lg:p-14">
      <div className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
        <svg aria-hidden="true" width="34" height="34" viewBox="0 0 36 36">
          <path
            fill="#bef08d"
            d="M2 29C-1 12 10 4 33 3C32 23 22 36 7 31L25 11Z"
          />
        </svg>
        GreenFuel CRM
      </div>
      <p className="relative z-10 mt-2 text-sm text-[#d5ecde] md:mt-16 md:text-4xl md:leading-[1.15] md:font-semibold md:tracking-tight md:text-white lg:text-[44px]">
        Customer Service <br className="hidden md:block" />
        Management
      </p>
      <svg
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 hidden w-full md:block"
        viewBox="0 0 540 310"
      >
        <circle cx="392" cy="116" r="57" fill="#d5ef9e" />
        <path fill="#36735b" d="M0 98Q82 62 184 115T370 130T540 65V310H0Z" />
        <path fill="#4d926c" d="M0 178Q156 85 290 147T540 130V310H0Z" />
        <path fill="#94c980" d="M0 205Q140 218 290 168T540 145V310H0Z" />
        <path fill="#245b44" d="M0 139Q135 190 235 210T540 205V310H0Z" />
        <path fill="#123c2c" d="M0 231Q142 296 330 221T540 180V310H0Z" />
        <path
          fill="#b5da95"
          d="M54 310C157 218 470 216 310 170C507 211 278 229 201 310Z"
        />
        <g stroke="#e6f3df" strokeWidth="2" fill="none" strokeLinecap="round">
          {[
            [108, 76, 1],
            [189, 106, 0.72],
            [63, 125, 0.5],
          ].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path d="M-2 105L0 0L2 105Z" fill="#e6f3df" />
              {[0, 120, 240].map((a) => (
                <path
                  key={a}
                  transform={`rotate(${a})`}
                  d="M0 0L-2 -18L0 -60L2 -18Z"
                  fill="#e6f3df"
                />
              ))}
              <circle r="3" fill="#123c2c" />
            </g>
          ))}
          <path d="M246 65q6 -2 10 4q4 -7 10 -7M279 47q5 -2 9 3q3 -6 8 -6" />
        </g>
      </svg>
    </div>
  );
}
