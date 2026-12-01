export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (e) {
    if (specifier.startsWith('.') && !/\.\w+$/.test(specifier)) return nextResolve(specifier + '.ts', context);
    throw e;
  }
}
