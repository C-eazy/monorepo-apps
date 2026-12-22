import { Empty, Tree } from "antd";
import { useMemo } from "react";

export type CheckTreeNode = {
  key: string;
  title: string;
  description?: string;
  children?: CheckTreeNode[];
};

function collectLeaves(nodes: CheckTreeNode[], leaves = new Set<string>()) {
  for (const node of nodes) {
    if (node.children?.length) {
      collectLeaves(node.children, leaves);
    } else {
      leaves.add(node.key);
    }
  }
  return leaves;
}

function collectKeys(nodes: CheckTreeNode[], keys: string[] = []) {
  for (const node of nodes) {
    keys.push(node.key);
    if (node.children?.length) {
      collectKeys(node.children, keys);
    }
  }
  return keys;
}

function toTreeData(nodes: CheckTreeNode[]): { key: string; title: string; children?: ReturnType<typeof toTreeData> }[] {
  return nodes.map((node) => ({
    key: node.key,
    title: node.description ? `${node.title}（${node.description}）` : node.title,
    children: node.children?.length ? toTreeData(node.children) : undefined,
  }));
}

export function CheckTree({
  nodes,
  value,
  onChange,
  height = 360,
  disabled = false,
}: {
  nodes: CheckTreeNode[];
  value: string[];
  onChange?: (keys: string[]) => void;
  height?: number;
  disabled?: boolean;
}) {
  const leaves = useMemo(() => collectLeaves(nodes), [nodes]);
  const allKeys = useMemo(() => collectKeys(nodes), [nodes]);
  const treeData = useMemo(() => toTreeData(nodes), [nodes]);
  if (nodes.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可选项" />;
  }
  return (
    <Tree
      checkable
      selectable={false}
      disabled={disabled}
      height={height}
      defaultExpandedKeys={allKeys}
      treeData={treeData}
      checkedKeys={value.filter((key) => leaves.has(key))}
      onCheck={(checked, info) => {
        const full = Array.isArray(checked) ? checked : checked.checked;
        const half = info.halfCheckedKeys ?? [];
        onChange?.([...new Set([...full, ...half].map(String))]);
      }}
    />
  );
}
