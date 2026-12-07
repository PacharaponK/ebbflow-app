// @types/react does not declare MathML Core elements yet. Declare the ones this app uses;
// React itself renders them as ordinary DOM elements in the MathML namespace.
import type { HTMLAttributes } from 'react'

type MathMLProps = HTMLAttributes<MathMLElement> & { display?: 'block' | 'inline' }

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      math: MathMLProps
      mrow: MathMLProps
      mi: MathMLProps
      mn: MathMLProps
      mo: MathMLProps
      msup: MathMLProps
      mfrac: MathMLProps
    }
  }
}
