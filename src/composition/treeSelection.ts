interface TreeNode<Key, Node> {
  readonly data: unknown;
  readonly path: readonly Key[];
  readonly children: readonly Node[];
}

function locateRetained<
  Node extends { data: unknown; children: readonly Node[] },
>(node: Node, data: unknown): Node | undefined {
  if (node.data === data) return node;
  for (const child of node.children) {
    const retained = locateRetained(child, data);
    if (retained) return retained;
  }
}

/** Carry a selected item through immutable edits, reorders and removal. */
export function reconcileTreeSelection<Key, Node extends TreeNode<Key, Node>>(
  tree: Node,
  previous: Node,
  previousTree: Node,
  find: (node: Node, path: readonly Key[]) => Node | undefined,
  findParent: (node: Node, path: readonly Key[]) => Node,
): Node {
  const retained = locateRetained(tree, previous.data);
  if (retained) return retained;
  const parent = findParent(tree, previous.path);
  const oldParent = findParent(previousTree, previous.path);
  if (
    previous.path.length &&
    parent.children.length < oldParent.children.length
  )
    return parent;
  return find(tree, previous.path) ?? parent;
}
