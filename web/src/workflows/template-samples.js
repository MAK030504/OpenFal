// All six commands read a private, user-exported pair.json from the current folder.
// This is the local loopback runner. Never embed a session token in downloaded code.
export function example(mode, lang) {
  if (!['stream', 'queue'].includes(mode)) throw Error('Select Stream or Queue.')
  if (!['JavaScript', 'Python', 'cURL'].includes(lang)) throw Error('Choose a supported language.')
  const base = 'http://127.0.0.1:8789/templates/pair/'
  const stream = mode === 'stream'
  if (lang === 'JavaScript')
    return `// Save as run.mjs and run with Node 22
import { readFile, writeFile } from 'node:fs/promises'
const url = '${base}'
const token = process.env.STUDIO_TOKEN
if (!token) throw Error('Set STUDIO_TOKEN in this shell')
const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
const response = await fetch(url + '${mode}', {
  method: 'POST', headers, body: await readFile('pair.json')
})
if (!response.ok) throw Error(await response.text())
${
  stream
    ? `let result, buffer = ''
for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
  const rows = (buffer + chunk).split('\\n')
  buffer = rows.pop()
  for (const row of rows) {
    result = JSON.parse(row)
    console.log(result.step)
  }
}
if (buffer.trim()) result = JSON.parse(buffer)
if (!result) throw Error('No response from the local runner. Check its connection.')`
    : `let result = await response.json()
while (['queued','running'].includes(result.state)) {
  await new Promise(resolve => setTimeout(resolve, 1000))
  const poll = await fetch(url + result.id + '/result', { headers })
  if (!poll.ok) throw Error(await poll.text())
  result = await poll.json()
  console.log(result.step)
}`
}
if (result.state !== 'completed') throw Error(result.error || result.state)
for (const [key, path] of [['image','frame.png'],['video','clip.mp4']]) {
  if (result[key]) await writeFile(path, Buffer.from(result[key].split(',')[1], 'base64'))
}`
  if (lang === 'Python')
    return `# Save as run.py and run with Python 3.9+
import asyncio, base64, json, os, urllib.request
from pathlib import Path
url = "${base}"
headers = {"Authorization": "Bearer " + os.environ["STUDIO_TOKEN"], "Content-Type": "application/json"}

def request(path, body=None):
    req = urllib.request.Request(url + path, body, headers)
    with urllib.request.urlopen(req, timeout=4000) as response:
        if path == "stream":
            result = None
            for line in response:
                result = json.loads(line)
                print(result["step"])
            if result is None:
                raise RuntimeError("No response from the local runner. Check its connection.")
            return result
        return json.load(response)

async def main():
    result = await asyncio.to_thread(request, "${mode}", Path("pair.json").read_bytes())
${
  stream
    ? ''
    : `    while result["state"] in ("queued", "running"):
        await asyncio.sleep(1)
        result = await asyncio.to_thread(request, result["id"] + "/result")
        print(result["step"])
`
}    if result["state"] != "completed":
        raise RuntimeError(result.get("error", result["state"]))
    for key, path in (("image", "frame.png"), ("video", "clip.mp4")):
        if key in result:
            Path(path).write_bytes(base64.b64decode(result[key].split(",")[1]))

asyncio.run(main())`
  return `# POSIX shell with curl and Python 3
set -eu
url=${base}
call() {
  curl --silent --show-error --fail --no-buffer \\
    -H "Authorization: Bearer ${'${STUDIO_TOKEN:?Set STUDIO_TOKEN}'}" \\
    -H 'Content-Type: application/json' "$@"
}
${
  stream
    ? `call --data-binary @pair.json "${'$'}{url}stream" > events.ndjson
tail -n 1 events.ndjson > result.json`
    : `call --data-binary @pair.json "${'$'}{url}queue" > result.json
id=$(python3 -c 'import json; print(json.load(open("result.json"))["id"])')
while python3 -c 'import json; exit(json.load(open("result.json"))["state"] in ["completed","failed","cancelled"])'
do
  sleep 1
  call "${'$'}{url}${'$'}id/result" > result.json
done`
}
python3 - <<'PY'
import base64, json
from pathlib import Path
job = json.loads(Path('result.json').read_text())
if job['state'] != 'completed':
    raise SystemExit(job.get('error', job['state']))
for key, path in [('image', 'frame.png'), ('video', 'clip.mp4')]:
    if key in job:
        Path(path).write_bytes(base64.b64decode(job[key].split(',')[1]))
PY`
}
