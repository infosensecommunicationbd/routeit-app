/**
 * Keeps React alive while Google Translate is rewriting the page.
 *
 * Google wraps every text node in a <font> element. React still holds the old
 * text node, so its next update calls removeChild / insertBefore on a node whose
 * parent has changed and throws "Failed to execute 'removeChild' on 'Node': The
 * node to be removed is not a child of this node", which blanks the screen.
 * This is the widely used workaround: tolerate that case instead of throwing.
 *
 * It patches two DOM methods for the whole page, so it is installed only when a
 * translation is first switched on, never for English visitors, and only once.
 */
let installed = false;
let warned = false;

const warnOnce = (method: string) => {
  if (warned) return;
  warned = true;
  console.warn(`[siteTranslate] ${method} skipped: Google Translate moved the node React was updating.`);
};

export const installTranslateGuard = (): void => {
  if (installed || typeof Node === 'undefined') return;
  installed = true;

  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function removeChildGuarded<T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      warnOnce('removeChild');
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function insertBeforeGuarded<T extends Node>(
    this: Node,
    newNode: T,
    referenceNode: Node | null,
  ): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      warnOnce('insertBefore');
      return newNode;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
};
