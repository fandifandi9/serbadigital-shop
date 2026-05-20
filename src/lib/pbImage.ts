import { PB_URL } from "./pocketbase"

export function pbFile(collection: string, id: string, file: string) {
  return `${PB_URL}/api/files/${collection}/${id}/${file}`
}
