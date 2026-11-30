import { Link } from 'react-router-dom'

function ClosingCTA() {
  return (
    <section className="closing wrap">
      <h2>Good things start with a next step.</h2>

      <Link to="/register" className="button primary">
        Let&apos;s get organized <span>↗</span>
      </Link>
    </section>
  )
}

export default ClosingCTA