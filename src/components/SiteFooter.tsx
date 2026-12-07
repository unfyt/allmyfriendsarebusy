const LINKEDIN_URL = 'https://www.linkedin.com/in/ralphroquetoronto/'

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p className="site-footer__note">
        <span className="site-footer__heart" aria-hidden="true">
          ♥
        </span>
        <a
          className="site-footer__link"
          href={LINKEDIN_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          check me out on LinkedIn
        </a>
      </p>
    </footer>
  )
}
