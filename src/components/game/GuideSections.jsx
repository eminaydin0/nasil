import SectionHead from './SectionHead';

function Block({ block }) {
  if (block.p) return <p className="gd-prose">{block.p}</p>;
  if (block.note) return <p className="gd-guide-note">{block.note}</p>;
  if (block.list || block.steps) {
    const List = block.steps ? 'ol' : 'ul';
    return (
      <List className={`gd-prose gd-guide-list${block.steps ? ' gd-guide-list--steps' : ''}`}>
        {(block.steps || block.list).map((item) => <li key={item}>{item}</li>)}
      </List>
    );
  }
  if (block.table) {
    const { caption, head, rows } = block.table;
    return (
      <div className="gd-guide-table" role="region" aria-label={caption} tabIndex={0}>
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.join('|')}>
                {row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
}

/** Elle yazılmış rehber bölümleri (content/gameGuides.js); oyun sayfası ve alt sayfalar ortak kullanır. */
export default function GuideSections({ sections = [] }) {
  return sections.map((section) => (
    <section key={section.id} id={section.id} className="gd-card gd-section" aria-labelledby={`${section.id}-baslik`}>
      <SectionHead id={`${section.id}-baslik`} title={section.title} />
      <div className="gd-guide-body">
        {section.blocks.map((block, index) => <Block key={index} block={block} />)}
      </div>
    </section>
  ));
}
