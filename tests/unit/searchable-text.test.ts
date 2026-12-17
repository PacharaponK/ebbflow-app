import { htmlToText, searchableText } from '@/lib/html'

// Fields as the editor, Anki imports and CSV imports store them.
const FIELDS = [
  '',
  '<p></p>',
  '<p>猫</p>',
  '<p><b>犬</b> and <i>cat</i></p><p>second line</p>',
  'แมว<br>cat<br/>chat<br />Katze',
  '<div>Anki&nbsp;style &amp; entities &lt;tag&gt; &quot;quoted&quot; &#39;one&#39; &#x2764;</div>',
  '<ul><li>one</li><li>two <u>under</u></li></ul><ol><li>first</li></ol>',
  '<p>{{c1::Tokyo::city}} is in {{c2::Japan}}</p>',
  '<p>maths \\(x^2 + y_1 < 3\\) inline</p>',
  '<p><img src="a.png" alt="ignored"> caption</p>',
  '<span style="color: rgb(255, 0, 0); font-size: 20px">red</span> text',
  '<p>before<!-- a comment --> after</p>',
  '<p>safe</p><script>alert("x")</script><style>p { color: red }</style>',
  '<blockquote>quoted</blockquote><pre>code\n  indented</pre>',
  'plain text without tags',
  '<p>a</p>\n\n<p>b</p>',
  '<table><tr><td>cell 1</td><td>cell 2</td></tr></table>',
  '<p>ภาษาไทย ไม่มีช่องว่าง ระหว่างคำ</p>',
]

const words = (text: string) => text.split(/\s+/).filter(Boolean)

describe('searchable text', () => {
  it.each(FIELDS)('finds the same words as the shown text: %s', (html) => {
    expect(words(searchableText(html))).toEqual(words(htmlToText(html)))
  })

  it('keeps line breaks between blocks, like the shown text', () => {
    expect(searchableText('<p>one</p><p>two</p>')).toBe('one\ntwo')
    expect(searchableText('a<br>b')).toBe('a\nb')
  })

  it('never turns entity text into tags', () => {
    expect(searchableText('&lt;img src=x onerror=alert(1)&gt;')).toBe(
      '<img src=x onerror=alert(1)>',
    )
  })
})
