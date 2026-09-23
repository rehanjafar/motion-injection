import { spawnSync } from 'node:child_process';
import { openSync, readSync, closeSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function check(args) {
  const result = spawnSync('/usr/bin/codesign', args, {encoding:'utf8',timeout:30000});
  if(result.status !== 0) throw new Error(`Mac signature verification failed: ${result.error?.message || result.stderr}`);
}
export function verifyMacSignature(appPath) {
  if(process.platform !== 'darwin') throw new Error('Verify Mac signatures on macOS.');
  check(['--verify','--deep','--strict','--verbose=2',appPath]);
  let binaries=0;
  function visit(directory) {
    for(const item of readdirSync(directory,{withFileTypes:true})) {
      const file=path.join(directory,item.name);
      if(item.isDirectory())visit(file);
      else if(item.isFile()) {
        const header=Buffer.alloc(4),fd=openSync(file,'r');let length;
        try {length=readSync(fd,header,0,4,0);}finally{closeSync(fd);}
        if(length===4 && [0xfeedface,0xfeedfacf,0xcefaedfe,0xcffaedfe,0xcafebabe,0xbebafeca,0xcafebabf,0xbfbafeca].includes(header.readUInt32BE(0))) {
          check(['--verify','--strict','--verbose=2',file]);binaries++;
        }
      }
    }
  }
  visit(path.join(appPath,'Contents'));
  console.log(`Mac bundle resource seal and ${binaries} native binary signatures verified. This does not establish Apple notarization or Gatekeeper approval.`);
  return binaries;
}
export async function afterSign(context) {
  if(context.electronPlatformName === 'darwin')verifyMacSignature(path.join(context.appOutDir,`${context.packager.appInfo.productFilename}.app`));
}
export default afterSign;
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {verifyMacSignature(path.resolve(process.argv[2] || 'release/mac-arm64/Ghost Transit.app'));}
  catch(error) {console.error(error.message);process.exitCode=1;}
}
