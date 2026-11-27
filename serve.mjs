import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary' };

export function serve(port = 8080) {
  return createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      const local = relative(root, file);
      if (local === '..' || local.startsWith(`..${sep}`)) throw new Error('File outside project');
      if (!(await stat(file)).isFile()) throw new Error('Not a file');
      response.writeHead(200, { 'Content-Type': `${types[extname(file)] ?? 'application/octet-stream'}` });
      createReadStream(file).pipe(response);
    } catch {
      response.writeHead(404).end('Not found');
    }
  }).listen(port, 'localhost');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const requestedPort = process.argv[2] === undefined ? 8080 : Number(process.argv[2]);
  const server = serve(Number.isInteger(requestedPort) ? requestedPort : 8080);
  server.on('listening', () => {
    const url = `http://localhost:${server.address().port}/`;
    console.log(url);
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      spawn('explorer.exe', [url], { stdio: 'ignore', detached: true }).unref();
    }
  });
}
