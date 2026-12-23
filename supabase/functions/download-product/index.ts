import { admin, json, serveUser } from '../_shared/lib.ts'

serveUser(async ({ orderId }, user) => {
  if (typeof orderId !== 'string') return json({ error: 'Missing orderId' }, 400)

  const { data: order } = await admin
    .from('orders')
    .select('status,user_id,products(product_type,file_url)')
    .eq('id', orderId)
    .single()

  const product = Array.isArray(order?.products) ? order?.products[0] : order?.products
  if (!order || order.user_id !== user.id || order.status !== 'paid' || !product?.file_url) {
    return json({ error: 'No paid download found for this order.' }, 403)
  }

  // file_url is a path inside the PRIVATE "products" bucket; link is valid for 5 minutes
  const { data, error } = await admin.storage.from('products').createSignedUrl(product.file_url, 300)
  if (error || !data) return json({ error: 'Could not create download link.' }, 500)
  return json({ url: data.signedUrl })
})
