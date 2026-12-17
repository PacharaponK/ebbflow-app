import { createHash } from 'node:crypto'
import {
  contentSecurityPolicy,
  inlineScriptHashes,
  withContentSecurityPolicy,
} from '../../csp.config.ts'

const hash = (text: string) => createHash('sha256').update(text).digest('base64')

const PAGE =
  '<!DOCTYPE html><html><head><meta charSet="utf-8"/><title>x</title>' +
  '<script>window.a = 1</script>' +
  '<script type="application/ld+json">{"@type":"Thing"}</script>' +
  '<script type="module" async="">import "/assets/x.js"</script>' +
  '<script src="/assets/y.js"></script>' +
  '</head><body><p>on=fine</p><script>window.a = 1</script></body></html>'

describe('content security policy', () => {
  it('hashes the inline scripts a browser runs, not data blocks or files', () => {
    expect(inlineScriptHashes(PAGE)).toEqual([
      hash('window.a = 1'),
      hash('import "/assets/x.js"'),
      hash('window.a = 1'),
    ])
  })

  it('allows only this site, the page’s own inline scripts and WebAssembly', () => {
    const policy = contentSecurityPolicy(['abc=', 'abc='])
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval' 'sha256-abc='; ")
    expect(policy).not.toContain("'unsafe-eval'")
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("worker-src 'self' blob:")
  })

  it('puts the policy right after the charset, before any script', () => {
    const html = withContentSecurityPolicy(PAGE)
    const meta = html.indexOf('http-equiv="Content-Security-Policy"')
    expect(html.indexOf('<meta charSet="utf-8"/>')).toBeLessThan(meta)
    expect(meta).toBeLessThan(html.indexOf('<script'))
    expect(html).toContain(`'sha256-${hash('import "/assets/x.js"')}'`)
  })

  it('stops the build on what the policy would break or already has', () => {
    expect(() =>
      withContentSecurityPolicy('<html><head></head><body><button onclick="x()">'),
    ).toThrow(/event handler/)
    expect(() => withContentSecurityPolicy(withContentSecurityPolicy(PAGE))).toThrow(
      /already/,
    )
    expect(() => withContentSecurityPolicy('<p>no head</p>')).toThrow(/no <head>/)
  })
})
