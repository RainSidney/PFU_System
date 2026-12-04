import { useState } from 'react';
import { Link } from 'react-router';

const ABOUT_CONTENT = {
  title: 'About PFU Clothing Line',
  leadImage: {
    src: '/images/SaintIceAbout.jpg',
    alt: 'Saint Ice, founder of PFU Clothing Line.',
    caption: 'Saint Ice, founder of PFU Clothing Line.',
  },
  introParagraphs: [
    'PFU Clothing Line is a small local brand making simple, comfortable everyday clothing.',
    'Every piece is designed to last, and every order is packed by hand—built from the ground up with heavyweight cuts, raw graphics, and zero mass-produced filler.',
  ],
  galleryColumns: [
    {
      id: 'col-1',
      src: '/images/Jabo.jpg',
      alt: 'Jabo',
      tag: '01 / Jabo vs Boy Sleuth',
      title: 'BLACK WIDOW',
    },
    {
      id: 'col-2',
      src: '/images/Si7ick.jpg',
      alt: 'Si7ick',
      tag: '02 / Ivar vs Si7ick',
      title: '444',
    },
    {
      id: 'col-3',
      src: '/images/Blitz.jpg',
      alt: 'Blitz',
      tag: '03 / VLD vs Blitzen',
      title: 'NITE',
    },
  ],
  closingParagraphs: [
    'What started as late-night sketches, test prints, and small-batch drops turned into a uniform for people who move with purpose. We keep runs intentional so every stitch, collar rib, and print feels right the moment you throw it on.',
    'Do you believe in divine intervention? Pull up to the shop, grab a piece, and wear it until it tells its own story.',
  ],
};

export default function About() {
  const [hoveredCol, setHoveredCol] = useState(null);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      {/* 1. Title */}
      <header className="mb-8">
        <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-neutral-500 uppercase">
          Our Story
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-neutral-950 sm:text-5xl">
          {ABOUT_CONTENT.title}
        </h1>
      </header>

      {/* 2. Primary Image right after Title */}
      <figure className="mb-10 overflow-hidden rounded-2xl bg-neutral-900">
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <img
            src={ABOUT_CONTENT.leadImage.src}
            alt={ABOUT_CONTENT.leadImage.alt}
            className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          {ABOUT_CONTENT.leadImage.caption && (
            <figcaption className="absolute bottom-4 left-4 rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium tracking-[0.16em] text-white/90 uppercase backdrop-blur-xs">
              {ABOUT_CONTENT.leadImage.caption}
            </figcaption>
          )}
        </div>
      </figure>

      {/* 3. First Text Block */}
      <section className="mb-12 max-w-3xl space-y-4 text-base leading-relaxed text-neutral-700 sm:text-lg">
        {ABOUT_CONTENT.introParagraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </section>

      {/* 4. Three Vertical Columns (Hovering expands one horizontally & adjusts the other two) */}
      <section aria-label="Brand gallery" className="mb-12">
        <div
          onMouseLeave={() => setHoveredCol(null)}
          className="flex h-[420px] flex-col gap-3 sm:h-[480px] sm:flex-row"
        >
          {ABOUT_CONTENT.galleryColumns.map((col, idx) => {
            const isExpanded = hoveredCol === idx;
            const isCompressed = hoveredCol !== null && hoveredCol !== idx;

            return (
              <div
                key={col.id}
                onMouseEnter={() => setHoveredCol(idx)}
                className={`group relative overflow-hidden rounded-2xl bg-neutral-900 transition-all duration-500 ease-out ${
                  isExpanded
                    ? 'flex-[2.6]'
                    : isCompressed
                      ? 'flex-[0.85]'
                      : 'flex-1'
                }`}
              >
                <img
                  src={col.src}
                  alt={col.alt}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent transition-opacity duration-300" />

                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-white/75 uppercase">
                    {col.tag}
                  </p>
                  <h2
                    className={`mt-1 font-semibold tracking-tight transition-all duration-300 ${
                      isExpanded ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
                    }`}
                  >
                    {col.title}
                  </h2>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Closing Text Block */}
      <section className="max-w-3xl space-y-4 text-base leading-relaxed text-neutral-700 sm:text-lg">
        {ABOUT_CONTENT.closingParagraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}

        <div className="pt-4">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
          >
            Explore the collection
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}