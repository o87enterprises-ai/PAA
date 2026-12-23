import { test } from 'node:test'
import assert from 'node:assert/strict'
import { youtubeId } from '../src/lib/youtube.ts'

test('youtubeId', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3',
    'https://youtu.be/dQw4w9WgXcQ?si=x',
    'https://m.youtube.com/shorts/dQw4w9WgXcQ',
    'https://youtube.com/live/dQw4w9WgXcQ',
  ])
    assert.equal(youtubeId(url), 'dQw4w9WgXcQ', url)
  for (const url of ['https://evil.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/@channel', 'not a url']) assert.equal(youtubeId(url), null, url)
})
