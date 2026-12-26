/**
 * A ready-to-paste prompt for an image generator (ChatGPT, Higgsfield…), in the light and colours of the
 * home film, so that every photo of the menu looks like it was taken on the same day.
 */
export function photoPrompt({ name, description, ingredients }) {
    return `Create a premium menu photo of one single dish or drink: "${(name || '').trim()}". ${(description || '').trim()}${ingredients ? ` Visible ingredients: ${ingredients}.` : ''}
SAME PRODUCT: if a photo is attached, keep exactly its product: same ingredients, same quantities, same colours, same plate or glass. Rebuild it perfectly sharp, with real food textures.
SIZE: vertical 4:5 image, 1200 x 1500 pixels. The whole product with its plate or glass is visible, perfectly centred, and fills about 70% of the image. Leave clear empty dark green space on all four sides, nothing touches the edges.
BACKGROUND: a plain, smooth, deep green studio background, colour #06443E, a little lighter behind the product and a little darker at the edges. It stands on a surface of the same deep green, with a soft natural shadow.
LIGHT: warm soft light from the upper right, like the glow of a wood fire, and a thin light on the edges so that the product stands out clearly.
ONLY THE PRODUCT: no hands, no people, no text, no logo, no other product, no table, no placemat, no cutlery, no watermark. Real photograph.`;
}
