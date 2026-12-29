// Apply only to the pinned sources, before Vite reads their imports. A moved
// boundary is an upgrade error, never a reason to re-enable hosted features.
const patches = {
  'main.ts'({ remove, cut }) {
    remove(/^import .* from '\.\/(?:publish|iframe-api|webmcp|file-read)';$/gm)
    cut('const getURLArgs =', 'const main =')
    remove('const url = new URL(window.location.href);')
    remove('registerPublishEvents(events);')
    remove('registerIframeApi(events);')
    remove('registerWebMCP(editor);')
    cut('const urlArgs = getURLArgs();', 'const overrides =', 'const urlArgs = {};\n    ')
    cut('    // handle load params', '};\n\nexport { main };')
  },
  'events.ts'({ remove }) {
    remove(/^.*(?:from '\.\/publish'|'publish\.userStatus').*$/gm)
  },
  'ui/editor.ts'({ remove, cut }) {
    remove(/^import .* from '.*(?:package\.json|playcanvas-logo\.png|about-popup|publish-settings-dialog)';$/gm)
    cut('        // favicon', '        // app\n')
    cut('        // app label', '        // canvas container\n')
    remove(/^.*(?:append\(appLabel\)|aboutPopup|publishSettingsDialog).*;$/gm)
    cut("        events.function('show.publishSettingsDialog'", "        events.function('show.importReview'")
    cut("        events.on('show.about'", "        events.function('showPopup'")
  },
  'ui/render-window.ts'({ replace }) {
    // The embedded editor uses an inline stylesheet. Give the detached
    // preview the identical styles when a user opens it in a new window.
    replace("doc.head.replaceChildren();", "doc.head.replaceChildren(document.getElementById('openfal-theme').cloneNode(true));")
    replace("'supersplat-render-preview'", "'openfal-render-preview'")
  },
  'ui/menu-panel.ts'({ replace }) {
    // Anchor submenus and tool flyouts inside the embedded viewport.
    replace("this.on('show', async () => {", `this.on('show', async () => {
            this.dom.style.translate = '';
            requestAnimationFrame(() => {
                if (this.hidden) return;
                const rect = this.dom.getBoundingClientRect();
                const dx = Math.max(6 - rect.left, Math.min(0, innerWidth - rect.right - 6));
                const dy = Math.max(6 - rect.top, Math.min(0, innerHeight - rect.bottom - 6));
                this.dom.style.translate = dx + 'px ' + dy + 'px';
            });`)
  },
  'ui/menu.ts'({ remove, cut }) {
    remove(/^import .* from '.*(?:iframe-api|logo\.svg|publish\.svg)';$/gm)
    cut('        // SuperSplat home', '        const buttonsContainer')
    remove('buttonsContainer.append(home);')
    remove('buttonsContainer.append(separator);')
    // The packaged HTML viewer includes hosted XR resources and links.
    cut("            {\n                // separator\n            },\n            {\n                text: () => i18n.t('menu.file.export.viewer'", '        ]);')
    cut("            {\n                // separator\n            },\n            {\n                text: () => i18n.t('menu.file.publish'", '        ]);')
    cut('        const videoTutorialsMenuPanel', '        this.append(menubar)', `        const helpMenuPanel = new MenuPanel([{
            text: () => i18n.t('menu.help.shortcuts'),
            icon: 'E136',
            onSelect: () => events.fire('show.shortcuts')
        }]);

`)
    remove('this.append(videoTutorialsMenuPanel);')
  },
  'asset-loader.ts'({ cut }) {
    cut('                        warning: {', '                    });')
  },
  'editor-session.ts'({ cut }) {
    cut('            importUrl: async', '            export: async')
  },
  'io/read/file-systems.ts'({ cut, remove }) {
    // A reference inside a local scene must never turn into a network fetch.
    remove(', UrlReadFileSystem')
    cut('    private urlFs:', '    onProgress: LoadProgressCallback')
    remove('baseUrl?: string')
    remove('this.urlFs = new UrlReadFileSystem(baseUrl);')
    cut('    // Preserve a format-bearing filename', '    // the sources handed out')
    cut('        // First check if we have a local blob', '\n    }\n}', `        return this.track(await this.blobFs.createSource(filename), filename);`)
  },
  'spherical-metadata.ts'({ replace }) {
    replace('>SuperSplat<', '>OpenFal<')
  },
  'render.ts'({ replace }) {
    replace(/'supersplat'/g, "'openfal'")
  },
  'doc.ts'({ replace }) {
    replace("'SuperSplat document'", "'OpenFal splat project'")
    replace("fileSelector.setAttribute('multiple', 'false');", 'fileSelector.multiple = false;')
    // A project can name embedded PLY resources only. In particular, never
    // pass a generator script or a remote address to the format dispatcher.
    replace('for (const resource of document.resources) {', `for (const resource of document.resources) {
                    if (typeof resource.filename !== 'string' || !/^[^/\\\\:?#]+\\.ply$/i.test(resource.filename))
                        throw new Error('Invalid project resource name.');`)
    // Reuse the complete native document serializer, swapping the file sink
    // for splat-transform's in-memory filesystem. Propagate errors to the host.
    replace('const loadDocument = async (file: File, handle?: FileSystemFileHandle)',
      'const loadDocument = async (file: File, handle?: FileSystemFileHandle, local = false)')
    replace("} catch (error) {\n            await events.invoke('showPopup', {",
      "} catch (error) {\n            if (local) throw error;\n            await events.invoke('showPopup', {")
    replace('compact?: boolean;', 'compact?: boolean; memory?: import("@playcanvas/splat-transform").MemoryFileSystem; signal?: AbortSignal;')
    replace('const browserFs = new BrowserFileSystem(', 'const browserFs = options.memory ?? new BrowserFileSystem(')
    replace('const zipFs = new ZipFileSystem(browserWriter);', `const zipFs = new ZipFileSystem(options.signal ? {
                get bytesWritten() { return browserWriter.bytesWritten; },
                write(data: Uint8Array) {
                    options.signal.throwIfAborted();
                    return browserWriter.write(data);
                },
                close: () => browserWriter.close(),
                abort: () => browserWriter.abort()
            } : browserWriter);`)
    replace('await options.stream?.abort()', 'if (options.memory) throw error;\n            await options.stream?.abort()')
    replace("    events.function('doc.new',", `    events.function('openfal.write', (memory, signal) => saveDocument({ memory, signal, filename: 'scene.ssproj' }));
    events.function('openfal.read', (file) => loadDocument(file, undefined, true));
    events.function('openfal.close', resetScene);

    events.function('doc.new',`)
  },
  // The binary decoder for GSAF is separately versioned. Only use formats
  // that can be shipped with the editor and its npm dependencies.
  'import-formats.ts'({ replace }) {
    replace(/\.\.\.modelExtensions, animationExtension, /g, '...modelExtensions, ')
  },
  'import-analysis.ts'({ cut, remove }) {
    remove('    animationExtension,')
    cut('            : f.endsWith(animationExtension)', '              : isModelFile(f)')
  },
  'file-handler.ts'({ cut, remove }) {
    cut('            const baseUrl = mainFile.url', '            const model = await scene.assetLoader.load(', `            const fileSystem = new MappedReadFileSystem();
            for (const f of files) {
                if (!f.contents) throw new Error('Choose a file from this device.');
                fileSystem.addFile(f.filename, f.contents, f.handle ?? null);
            }

`)
    cut('                    // load ssproj document.', "                    await events.invoke('doc.load'", '                    const contents = files[i].contents;\n')
    remove('    animationExtension,')
    remove('            animationExtension\n')
    cut('    gsaf: {', '    indexTxt: {')
    remove('                        filePickerTypes.gsaf,')
    remove('                    filename.endsWith(animationExtension) ||')
    remove('GsafReader, ')
    cut('    // read and open a GSAF', '    // figure out what the set')
    cut('                } else if (filename.endsWith(animationExtension))', '                } else if (isModelFile(filename))')
    cut('        // open each GSAF', '            if (!reviewed.length)', '        const reviewed = groups;\n')
    cut("                } else if (group.kind === 'animation')", "                } else if (group.kind === 'sequence'")
    cut('        } finally {\n            // release the readers', "    };\n\n    events.function('import'")
  },
  'io/read/index.ts'({ remove }) {
    remove("export { GsafReader } from './gsaf-decoder';")
  },
  // Vite transpiles one file at a time, so erase type-only re-exports.
  'io/index.ts'({ remove, replace }) {
    remove('    GsafReader')
    replace('ProgressWriter, WriteTarget', 'ProgressWriter, type WriteTarget')
  },
  'io/write/index.ts'({ replace }) {
    replace('pickWriteTarget, WriteTarget', 'pickWriteTarget, type WriteTarget')
  },
  'data-processor/index.ts'({ replace }) {
    replace('export { MaskOptions,', 'export type { MaskOptions,')
  },
  'sequence.ts'({ cut, remove, replace }) {
    remove("import type { GsafReader } from './io';")
    cut('// GSAF file:', '// One loaded sequence:')
    replace('private files: File[];', 'readonly files: File[];')
    replace("events.fire('timeline.frames', Math.max", "events.fire('timeline.setFrames', Math.max")
    // .ssproj embeds the current frame. Retain the rest of the original
    // sequence in the OpenFal project and reattach it to that same layer.
    cut("    events.on('sequence.setGsaf'", "    events.on('timeline.frame'", `    events.function('openfal.sequences', () => {
        const layers = events.invoke('scene.allSplats');
        return sequences.filter(seq => layers.includes(seq.splat)).map(seq => ({
            layer: layers.indexOf(seq.splat), files: (seq.source as PlyFrameSource).files,
            frame: seq.currentFrame
        }));
    });
    events.on('openfal.restoreSequences', (saved) => {
        const layers = events.invoke('scene.allSplats');
        for (const { layer, files, frame } of saved) {
            const seq = new Sequence(new PlyFrameSource(files, scene));
            seq.splat = layers[layer];
            seq.currentFrame = frame;
            sequences.push(seq);
        }
    });

`)
  },
}

export function patch(name, read) {
  if (!Object.hasOwn(patches, name)) return
  let source = read()
  const fail = () => { throw Error('Update the OpenFal patch for SuperSplat ' + name) }
  const replace = (before, after) => {
    const next = source.replace(before, after)
    if (next === source) fail()
    source = next
  }
  const cut = (from, until, replacement = '') => {
    const start = source.indexOf(from)
    const end = source.indexOf(until, start + from.length)
    if (start < 0 || end < 0) fail()
    source = source.slice(0, start) + replacement + source.slice(end)
  }
  patches[name]({ cut, replace, remove: (before) => replace(before, '') })
  return source
}
