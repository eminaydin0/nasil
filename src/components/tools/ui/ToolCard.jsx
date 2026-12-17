import { Link } from 'react-router-dom';
import { toolPhoto } from '../../../constants/tools';

export default function ToolCard({ tool, eager = false }) {
  return (
    <Link to={tool.link} className="tk-card">
      <img
        src={toolPhoto(tool.photo, 'sm')}
        srcSet={`${toolPhoto(tool.photo, 'sm')} 400w, ${toolPhoto(tool.photo, 'md')} 960w`}
        sizes="(max-width: 719px) 60vw, 260px"
        alt=""
        width="400"
        height="250"
        loading={eager ? 'eager' : 'lazy'}
      />
      <span>
        <strong>{tool.title}</strong>
        <small>{tool.job}</small>
      </span>
    </Link>
  );
}
