import type { CollectionBeforeOperationHook } from 'payload'

import { findDocumentIdOfVersion } from '../database/versions.js'
import type { Id } from '../path/build-path-and-ancestors.js'
import { getBulkOperation, startBulkOperation } from './context.js'

// Runs in beforeOperation because it runs once for each operation, before any of its documents, and
// tells a bulk operation (no id) from one by id.
export const startBulkOperationBeforeOperation: CollectionBeforeOperationHook = async ({ args, collection, operation, req }) => {
  if (operation !== 'update' && operation !== 'delete' && operation !== 'restoreVersion') return
  const { slug } = collection
  const id = 'id' in args ? (args.id as Id | undefined) : undefined
  if (!id) {
    // A fresh one, since Payload skips afterOperation when an operation throws and so leaves a failed
    // one's behind.
    if (operation !== 'restoreVersion') startBulkOperation(req, slug)
    return
  }
  // A delete saves nothing, so a delete by id has nothing to mark, and nor has an operation by id while
  // no bulk operation of its collection runs on the request.
  if (operation === 'delete' || !getBulkOperation(req, slug)) return
  // A restore names the version, so the document is read off it.
  const saved = operation === 'restoreVersion' ? await findDocumentIdOfVersion(slug, id, req) : id
  if (saved === undefined) return
  // What the bulk operation took never refuses it, also after that one failed.
  getBulkOperation(req, slug)?.savedOnTheirOwn.add(String(saved))
}
