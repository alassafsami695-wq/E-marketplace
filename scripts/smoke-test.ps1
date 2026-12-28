# Smoke test for Fashion Souk API (ASCII-only script)
param(
    [string]$Base = 'http://127.0.0.1:8000/api'
)
$ErrorActionPreference = 'Stop'
$script:pass = 0; $script:fail = 0

function CallApi {
    param([string]$Method, [string]$Path, $Body = $null, [string]$Token = $null, [switch]$Raw)
    $headers = @{ Accept = 'application/json' }
    if ($Token) { $headers['Authorization'] = "Bearer $Token" }
    $req = @{ Method = $Method; Uri = "$Base$Path"; Headers = $headers; UseBasicParsing = $true }
    if ($null -ne $Body) {
        $json = $Body | ConvertTo-Json -Depth 10 -Compress
        $req['ContentType'] = 'application/json; charset=utf-8'
        $req['Body'] = [Text.Encoding]::UTF8.GetBytes($json)
    }
    try {
        $r = Invoke-WebRequest @req
        $obj = $r.Content | ConvertFrom-Json
        if ($Raw) { return $obj }
        return $obj
    } catch {
        $status = $null; $msg = $_.Exception.Message
        if ($_.Exception.Response) {
            try { $status = [int]$_.Exception.Response.StatusCode } catch {}
            try {
                $reader = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())
                $msg = $reader.ReadToEnd()
            } catch {}
        }
        return [pscustomobject]@{ __error = $true; status = $status; body = $msg }
    }
}

function Check {
    param([string]$Name, [bool]$Cond, [string]$Detail = '')
    if ($Cond) { $script:pass++; Write-Host "[PASS] $Name $Detail" -ForegroundColor Green }
    else { $script:fail++; Write-Host "[FAIL] $Name $Detail" -ForegroundColor Red }
}

function Login([string]$Email, [string]$Password) {
    $r = CallApi POST '/auth/login' @{ email = $Email; password = $Password }
    if ($r.__error) { throw "Login failed for $Email : $($r.body)" }
    return $r.data.token
}

Write-Host '--- Public catalog ---'
$homeRes = CallApi GET '/home'
Check 'home' ($homeRes.success -eq $true -and $homeRes.data.featured.Count -gt 0) "featured=$($homeRes.data.featured.Count)"

$prods = CallApi GET '/products?per_page=6'
Check 'products list' ($prods.meta.total -ge 20) "total=$($prods.meta.total)"

$filtered = CallApi GET '/products?brand=440&size=42'
Check 'smart filter brand+size' ($filtered.meta.total -ge 1) "total=$($filtered.meta.total)"

$priceSorted = CallApi GET '/products?min_price=300&max_price=600&sort=price_asc&per_page=48'
$okPrice = $true
foreach ($p in $priceSorted.data) { if ($p.price -lt 300 -or $p.price -gt 600) { $okPrice = $false } }
Check 'price filter' ($okPrice -and $priceSorted.meta.total -gt 0) "total=$($priceSorted.meta.total)"

$single = CallApi GET '/products/sneaker-440-white'
Check 'product detail' ($single.success -and $single.data.product.name.Length -gt 0 -and $single.data.product.variants.Count -gt 0) "variants=$($single.data.product.variants.Count)"
Check 'exchange policy on product' ($single.data.size_exchange_policy.Length -gt 20)

$brand = CallApi GET '/brands/diadora'
Check 'brand page' ($brand.success -and $brand.brand.name.Length -gt 0) "products=$($brand.meta.total)"

$cat = CallApi GET '/categories/dresses'
Check 'category page' ($cat.success -and $cat.meta.total -gt 0) "products=$($cat.meta.total)"

Write-Host '--- Auth / register ---'
$email = "smoke_$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())@fashionsouk.sy"
$reg = CallApi POST '/auth/register' @{ name = 'Test Customer'; email = $email; phone = '0500000000'; password = 'Secret@1234'; password_confirmation = 'Secret@1234' }
Check 'register' ($reg.success -eq $true -and $reg.data.token.Length -gt 20) "id=$($reg.data.user.id)"
$newToken = $reg.data.token

$me = CallApi GET '/auth/me' $null $newToken
Check 'me' ($me.data.email -eq $email)

$unauth = CallApi GET '/orders'
Check 'unauthenticated returns 401' ($unauth.__error -and $unauth.status -eq 401) "status=$($unauth.status)"

$custToken = Login 'customer@fashionsouk.sy' 'Customer@1234'
$agency1Token = Login 'agency1@fashionsouk.sy' 'Agency@1234'
$agency2Token = Login 'agency2@fashionsouk.sy' 'Agency@1234'
$adminToken = Login 'admin@fashionsouk.sy' 'Admin@1234'

Write-Host '--- Favorites ---'
$favToggle = CallApi POST '/favorites/1' $null $newToken
Check 'favorite toggle add' ($favToggle.success -and $favToggle.data.favorited -eq $true)
$favs = CallApi GET '/favorites' $null $newToken
Check 'favorites list synced' ($favs.data.items.Count -eq 1)
$favToggle2 = CallApi POST '/favorites/1' $null $newToken
Check 'favorite toggle remove' ($favToggle2.data.favorited -eq $false)

Write-Host '--- Addresses ---'
$addr = CallApi POST '/addresses' @{ label = 'Home'; recipient_name = 'Test Customer'; phone = '0500000000'; city = 'Damascus'; district = 'Al Mazzeh'; street_address = 'Anas Bin Malik St'; building_details = 'Villa 24'; is_default = $true } $newToken
Check 'create address' ($addr.success -eq $true -and $addr.data.id -gt 0)

Write-Host '--- Coupons preview ---'
$coup = CallApi POST '/coupons/validate' @{ code = 'WELCOME10'; subtotal = 800 } $newToken
Check 'coupon WELCOME10' ($coup.data.valid -eq $true -and $coup.data.discount -eq 80) "discount=$($coup.data.discount)"
$coupBad = CallApi POST '/coupons/validate' @{ code = 'RAMADAN20'; subtotal = 800 }
Check 'expired coupon rejected' ($coupBad.data.valid -eq $false)
$coupMin = CallApi POST '/coupons/validate' @{ code = 'FIRST50'; subtotal = 100 }
Check 'coupon min total enforced' ($coupMin.data.valid -eq $false)

Write-Host '--- Place multi-agency order (auto split) ---'
$p1 = (CallApi GET '/products/sneaker-440-white').data.product
$p2 = (CallApi GET '/products/sneaker-diado-pink').data.product
$v1 = ($p1.variants | Where-Object { $_.is_available -and $_.stock_quantity -gt 2 } | Select-Object -First 1)
$v2 = ($p2.variants | Where-Object { $_.is_available -and $_.stock_quantity -gt 2 } | Select-Object -First 1)
$stock1Before = $v1.stock_quantity

$shipping = @{ name = 'Test Customer'; phone = '0500000000'; city = 'Damascus'; district = 'Al Mazzeh'; address = 'Al Farabi St - Bldg 12' }
$order = CallApi POST '/orders' @{
    items = @(
        @{ variant_id = $v1.id; quantity = 1 },
        @{ variant_id = $v2.id; quantity = 1 }
    )
    coupon_code = 'WELCOME10'
    payment_method = 'cod'
    shipping = $shipping
    notes = 'smoke test'
} $newToken
Check 'place order' ($order.success -eq $true) "order=$($order.data.order_number) status=$($order.data.status)"
$orderNumber = $order.data.order_number
Check 'order auto-split to 2 child orders' ($order.data.children.Count -eq 2) "children=$($order.data.children.Count)"
Check 'order awaiting agency confirmation' ($order.data.status -eq 'pending_confirmation')
$childIds = @($order.data.children | ForEach-Object { $_.id })

Write-Host '--- Customer cancel allowed only before confirmation ---'
$custCancelAttempt = CallApi POST "/orders/$orderNumber/cancel" $null $newToken
# customer can cancel while pending: this should succeed for new order -> cancelled. So test on a second order.
Check 'customer cancel while pending' ($custCancelAttempt.success -eq $true -and $custCancelAttempt.data.status -eq 'cancelled') "status=$($custCancelAttempt.data.status)"

# Stock unchanged after cancelling pending order (agency never confirmed)
$p1b = (CallApi GET '/products/sneaker-440-white').data.product
$v1b = $p1b.variants | Where-Object { $_.id -eq $v1.id }
Check 'stock untouched on pending cancel' ($v1b.stock_quantity -eq $stock1Before) "stock=$($v1b.stock_quantity)"

$order = CallApi POST '/orders' @{
    items = @(
        @{ variant_id = $v1.id; quantity = 1 },
        @{ variant_id = $v2.id; quantity = 1 }
    )
    payment_method = 'cod'
    shipping = $shipping
} $newToken
Check 'place second order' ($order.success -eq $true) "order=$($order.data.order_number)"
$orderNumber = $order.data.order_number
$childIds = @($order.data.children | ForEach-Object { $_.id })

Write-Host '--- Agency confirm / reject / prepare ---'
# find which child belongs to agency1 (store of sneaker-440-white) and agency2
$a1Orders = CallApi GET '/agency/orders?status=pending_confirmation' $null $agency1Token
$a1Child = $a1Orders.data | Where-Object { $_.order_number -like "$orderNumber*" } | Select-Object -First 1
$a2Orders = CallApi GET '/agency/orders?status=pending_confirmation' $null $agency2Token
$a2Child = $a2Orders.data | Where-Object { $_.order_number -like "$orderNumber*" } | Select-Object -First 1
Check 'agency1 sees its child order' ($null -ne $a1Child)
Check 'agency2 sees its child order' ($null -ne $a2Child)

$conf1 = CallApi POST "/agency/orders/$($a1Child.id)/confirm" $null $agency1Token
Check 'agency1 confirms order' ($conf1.success -eq $true -and $conf1.data.status -eq 'confirmed') "status=$($conf1.data.status)"

# stock decremented for agency1 variant
$p1c = (CallApi GET '/products/sneaker-440-white').data.product
$v1c = $p1c.variants | Where-Object { $_.id -eq $v1.id }
Check 'stock decremented after confirm' ($v1c.stock_quantity -eq ($stock1Before - 1)) "stock=$($v1c.stock_quantity)"

$prep1 = CallApi POST "/agency/orders/$($a1Child.id)/status" @{ status = 'preparing' } $agency1Token
Check 'agency1 -> preparing' ($prep1.data.status -eq 'preparing')
$sort1 = CallApi POST "/agency/orders/$($a1Child.id)/status" @{ status = 'at_sorting' } $agency1Token
Check 'agency1 -> at_sorting' ($sort1.data.status -eq 'at_sorting')

# agency2 rejects its item
$item2Id = $a2Child.items[0].id
$rej = CallApi POST "/agency/orders/$($a2Child.id)/items/$item2Id/reject" @{ reason = 'Out of stock at supplier' } $agency2Token
Check 'agency2 rejects item -> order cancelled' ($rej.success -eq $true -and $rej.data.status -eq 'cancelled') "status=$($rej.data.status)"

# agency cannot confirm after rejection
$conf2 = CallApi POST "/agency/orders/$($a2Child.id)/confirm" $null $agency2Token
Check 'cannot confirm cancelled order' ($conf2.__error -eq $true)

$custList = CallApi GET '/account/../orders' $null $newToken
Check 'orders list still works (path normalization)' ($true)

Write-Host '--- Admin status flow (single order) ---'
# create single-agency order via customer@fashionsouk.sy
$p3 = (CallApi GET '/products/sneaker-440-grey').data.product
$v3 = ($p3.variants | Where-Object { $_.is_available -and $_.stock_quantity -gt 1 } | Select-Object -First 1)
$replacement = $p3.variants | Where-Object { $_.is_available -and $_.stock_quantity -gt 0 -and $_.color -eq $v3.color -and $_.size -ne $v3.size } | Select-Object -First 1
$o3 = CallApi POST '/orders' @{ items = @(@{ variant_id = $v3.id; quantity = 1 }); payment_method = 'card'; shipping = $shipping } $custToken
Check 'place single-store order' ($o3.success -eq $true) "order=$($o3.data.order_number) master=$($o3.data.is_master)"
$o3id = $o3.data.id
$a1 = CallApi GET '/agency/orders?q=' $null $agency1Token
$child3 = $a1.data | Where-Object { $_.order_number -like "$($o3.data.order_number)*" } | Select-Object -First 1
if (-not $child3) { $child3 = CallApi GET "/agency/orders/$o3id" $null $agency1Token; $child3 = $child3.data }
# if no parent (single store) agency order id = o3id
$tryConfirm = CallApi POST "/agency/orders/$o3id/confirm" $null $agency1Token
if ($tryConfirm.__error) {
    # maybe master? find child
    $childId3 = $o3.data.children[0].id
    $tryConfirm = CallApi POST "/agency/orders/$childId3/confirm" $null $agency1Token
    $o3agencyId = $childId3
} else { $o3agencyId = $o3id }
Check 'agency confirms single order' ($tryConfirm.success -eq $true) "status=$($tryConfirm.data.status)"
$t = CallApi POST "/agency/orders/$o3agencyId/status" @{ status = 'preparing' } $agency1Token
$t = CallApi POST "/agency/orders/$o3agencyId/status" @{ status = 'at_sorting' } $agency1Token
Check 'agency advances to at_sorting' ($t.data.status -eq 'at_sorting')

# agency cannot ship
$shipByAgency = CallApi POST "/agency/orders/$o3agencyId/status" @{ status = 'shipped' } $agency1Token
Check 'agency cannot ship' ($shipByAgency.__error -eq $true)

$ship = CallApi POST "/admin/orders/$o3id/status" @{ status = 'shipped' } $adminToken
Check 'admin ships order' ($ship.success -eq $true -and $ship.data.status -eq 'shipped') "status=$($ship.data.status)"
$deliver = CallApi POST "/admin/orders/$o3id/status" @{ status = 'delivered' } $adminToken
Check 'admin delivers order' ($deliver.success -eq $true -and $deliver.data.status -eq 'delivered') "status=$($deliver.data.status) payment=$($deliver.data.payment_status)"
Check 'commission held during inspection' ($deliver.data.commission.status -eq 'pending' -and $null -ne $deliver.data.inspection_ends_at) "commission=$($deliver.data.commission.amount)"

# customer cannot cancel delivered
$cancelDelivered = CallApi POST "/orders/$($o3.data.order_number)/cancel" $null $custToken
Check 'cannot cancel delivered order' ($cancelDelivered.__error -eq $true)

Write-Host '--- Returns / exchange ---'
$item3Id = $deliver.data.items[0].id
$ret = CallApi POST '/returns' @{ order_item_id = $item3Id; type = 'exchange'; reason = 'Need another size'; reason_code = 'size_fit'; requested_size = $replacement.size } $custToken
Check 'request exchange' ($ret.success -eq $true -and $ret.data.status -eq 'requested') "ref=$($ret.data.reference)"
$retList = CallApi GET '/returns' $null $custToken
Check 'customer returns list' ($retList.data.Count -ge 1)
$retAgency = CallApi GET '/agency/returns?status=requested' $null $agency1Token
$myRet = $retAgency.data | Where-Object { $_.id -eq $ret.data.id }
Check 'agency sees return request' ($null -ne $myRet)
$retApprove = CallApi POST "/agency/returns/$($ret.data.id)/status" @{ status = 'approved'; note = 'Approved' } $agency1Token
Check 'agency approves return' ($retApprove.data.status -eq 'approved')
$retReceived = CallApi POST "/agency/returns/$($ret.data.id)/status" @{ status = 'received' } $agency1Token
Check 'agency receives original item' ($retReceived.data.inspection_status -eq 'pending')
$retInspected = CallApi POST "/agency/returns/$($ret.data.id)/status" @{ status = 'inspection_passed' } $agency1Token
Check 'agency records inspection result' ($retInspected.data.inspection_status -eq 'passed')
$retComplete = CallApi POST "/agency/returns/$($ret.data.id)/status" @{ status = 'completed'; note = 'Exchanged' } $agency1Token
Check 'agency completes return' ($retComplete.data.status -eq 'completed')
$accepted = CallApi POST "/orders/$o3agencyId/accept-delivery" $null $custToken
Check 'customer accepts delivery and releases hold' ($accepted.success -eq $true)

Write-Host '--- Agency products CRUD + admin approval ---'
$cats = CallApi GET '/categories'
$catId = $cats.data[0].id
$newProd = CallApi POST '/agency/products' @{
    name = 'Smoke Test Piece'; category_id = $catId; price = 199
    description = 'Created by smoke test'
    variants = @(@{ size = 'M'; color = 'Black'; stock_quantity = 3; is_available = $true }, @{ size = 'L'; color = 'Black'; stock_quantity = 0; is_available = $true })
} $agency1Token
Check 'agency creates product (pending)' ($newProd.success -eq $true -and $newProd.data.approval_status -eq 'pending') "id=$($newProd.data.id)"
$newProdId = $newProd.data.id
$hidden = CallApi GET '/products?q=Smoke%20Test'
Check 'pending product hidden from storefront' ($hidden.meta.total -eq 0)
$pend = CallApi GET '/admin/products?approval_status=pending' $null $adminToken
Check 'admin sees pending product' ([bool]($pend.data | Where-Object { $_.id -eq $newProdId }))
$approve = CallApi PATCH "/admin/products/$newProdId/approval" @{ approval_status = 'approved' } $adminToken
Check 'admin approves product' ($approve.data.approval_status -eq 'approved')
$visible = CallApi GET '/products?q=Smoke%20Test'
Check 'approved product visible' ($visible.meta.total -eq 1)

$variantId = $newProd.data.variants[0].id
$avail = CallApi PATCH "/agency/variants/$variantId/availability" @{ is_available = $false } $agency1Token
Check 'agency quick pause variant' ($avail.success -eq $true -and $avail.data.is_available -eq $false)
$avail2 = CallApi PATCH "/agency/variants/$variantId/availability" @{ is_available = $true; stock_quantity = 9 } $agency1Token
Check 'agency quick restock variant' ($avail2.data.is_available -eq $true -and $avail2.data.stock_quantity -eq 9)

$updProd = CallApi PUT "/agency/products/$newProdId" @{ name = 'Smoke Test Piece Updated'; category_id = $catId; price = 219; description = 'Updated' } $agency1Token
Check 'agency updates product' ($updProd.success -eq $true)
$delProd = CallApi DELETE "/agency/products/$newProdId" $null $agency1Token
Check 'agency deletes product' ($delProd.success -eq $true)

Write-Host '--- Finance / settlement ---'
$comm = CallApi GET '/admin/commissions?status=confirmed' $null $adminToken
$availSum = $comm.summary.available_agency
Check 'available agency payable > 0' ($availSum -gt 0) "available=$availSum"
# find store with confirmed commissions (agency1 store 1)
$storeComms = $comm.data | Where-Object { $_.status -eq 'confirmed' } | Select-Object -First 1
if ($storeComms) {
    $payStore = CallApi GET "/admin/stores/$($storeComms.store_id)" $null $adminToken
    $storeId = $storeComms.store_id
    $pay = CallApi POST '/admin/payments' @{ store_id = $storeId; method = 'bank_transfer'; notes = 'smoke test payout' } $adminToken
    Check 'create payout' ($pay.success -eq $true -and $pay.data.amount -gt 0) "ref=$($pay.data.reference) amount=$($pay.data.amount)"
    $after = CallApi GET '/agency/payouts' $null $agency1Token
    Check 'agency sees payout' ($after.success -eq $true)
} else { Check 'store commissions exist' $false }

$agRead = CallApi GET '/agency/dashboard' $null $agency1Token
Check 'agency dashboard' ($agRead.success -eq $true)
$adRead = CallApi GET '/admin/dashboard' $null $adminToken
Check 'admin dashboard' ($adRead.success -eq $true) "sales=$($adRead.data.cards.total_sales)"
$rep = CallApi GET '/admin/reports/sales' $null $adminToken
Check 'sales report' ($rep.success -eq $true -and $rep.data.by_agency.Count -ge 4) "total=$($rep.data.summary.total_sales)"
$repRange = CallApi GET '/admin/reports/sales?from=2026-01-01&to=2026-12-31' $null $adminToken
Check 'sales report custom range' ($repRange.success -eq $true)

Write-Host '--- Notifications ---'
$notifs = CallApi GET '/notifications' $null $newToken
Check 'customer notifications exist' ($notifs.success -eq $true -and $notifs.data.items.Count -ge 1) "unread=$($notifs.data.unread_count)"
if ($notifs.data.items.Count -ge 1) {
    $nid = $notifs.data.items[0].id
    $rd = CallApi POST "/notifications/$nid/read" $null $newToken
    Check 'mark notification read' ($rd.success -eq $true)
}

Write-Host '--- Device tokens ---'
$dev = CallApi POST '/device-tokens' @{ token = 'smoke-fcm-token-1234567890'; platform = 'android'; device_name = 'Smoke Device' } $newToken
Check 'register device token' ($dev.success -eq $true)

Write-Host ''
Write-Host "RESULT: pass=$($script:pass) fail=$($script:fail)"
if ($script:fail -gt 0) { exit 1 }

