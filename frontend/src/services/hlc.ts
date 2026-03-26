export interface HLCGenerator {
  next(): string;
}

export function createHLCGenerator(nodeId: string): HLCGenerator {
  let lastPhysicalMs = 0;
  let lastLogical = 0;

  return {
    next() {
      const now = Date.now();
      if (now > lastPhysicalMs) {
        lastPhysicalMs = now;
        lastLogical = 0;
      } else {
        lastLogical += 1;
      }

      return `${lastPhysicalMs}:${lastLogical}:${nodeId}`;
    },
  };
}

export function compareHLC(a: string, b: string): number {
  const parsedA = parseHLC(a);
  const parsedB = parseHLC(b);

  if (parsedA.physicalMs !== parsedB.physicalMs) {
    return parsedA.physicalMs - parsedB.physicalMs;
  }
  if (parsedA.logical !== parsedB.logical) {
    return parsedA.logical - parsedB.logical;
  }

  if (parsedA.nodeId === parsedB.nodeId) {
    return 0;
  }
  return parsedA.nodeId < parsedB.nodeId ? -1 : 1;
}

function parseHLC(value: string) {
  const [physicalRaw = '0', logicalRaw = '0', nodeId = ''] = value.split(':');
  return {
    physicalMs: Number.parseInt(physicalRaw, 10) || 0,
    logical: Number.parseInt(logicalRaw, 10) || 0,
    nodeId,
  };
}
