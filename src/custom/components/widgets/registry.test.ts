import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const widgetsJson = JSON.parse(readFileSync(resolve('src/data/definitions/widgets.json'), 'utf8')) as {
  widgets: Array<{ type: string; package: string; name: string; version: string; span: string; mobileMinH: number; category: string }>
}

const packagesJson = JSON.parse(readFileSync(resolve('src/data/definitions/packages.json'), 'utf8')) as {
  packages: Array<{ id: string; category: string }>
}

const registrySource = readFileSync(resolve('src/custom/components/widgets/registry.ts'), 'utf8')
const registryBlock = registrySource.slice(registrySource.indexOf('export const WIDGET_REGISTRY'))
const registryKeys = Array.from(registryBlock.matchAll(/^\s{8}([a-z][a-zA-Z0-9-]*): \{ title:/gm), (m) => m[1]!)

test('all 54 widgets are registered identically in widgets.json and WIDGET_REGISTRY', () => {
  const manifestTypes = widgetsJson.widgets.map((w) => w.type)
  assert.equal(new Set(manifestTypes).size, manifestTypes.length, 'duplicate widget types in widgets.json')
  assert.equal(manifestTypes.length, 54, 'expected 54 widget manifests')
  assert.deepEqual([...manifestTypes].sort(), [...registryKeys].sort())
})

test('every widget belongs to an existing package categorized as widgets (no sections)', () => {
  const pkgById = new Map(packagesJson.packages.map((p) => [p.id, p]))
  const sectionPackages = packagesJson.packages.filter((p) => p.category === 'sections')
  assert.equal(sectionPackages.length, 0, 'no package should remain categorized as sections')

  for (const w of widgetsJson.widgets) {
    const pkg = pkgById.get(w.package)
    assert.ok(pkg, `missing package ${w.package} for widget ${w.type}`)
    assert.equal(pkg.category, 'widgets', `package ${w.package} for ${w.type} must have category "widgets"`)
  }
})
