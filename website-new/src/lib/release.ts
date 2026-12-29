import { version } from '../../../package.json'
import { packages } from '../../../package-lock.json'

export const release = {
  label: 'v' + version,
  href: 'https://github.com/ersinkoc/vld/releases/tag/v' + version,
  zod: packages['node_modules/zod'].version,
}
