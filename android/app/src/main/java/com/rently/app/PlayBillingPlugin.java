package com.rently.app;

import androidx.annotation.NonNull;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billingClient;
    private PluginCall pendingCall;

    private void ensureClient() {
        if (billingClient == null) {
            billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases()
                .build();
        }
    }

    @PluginMethod
    public void purchaseSubscription(PluginCall call) {
        String sku = call.getString("sku");
        if (sku == null || sku.isEmpty()) {
            call.reject("SKU is required");
            return;
        }

        ensureClient();
        pendingCall = call;

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    resolveFallback("Play Billing unavailable: " + billingResult.getDebugMessage());
                    return;
                }
                queryAndLaunch(sku);
            }

            @Override
            public void onBillingServiceDisconnected() {
                resolveFallback("Play Billing service disconnected");
            }
        });
    }

    private void queryAndLaunch(String sku) {
        QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(sku)
            .setProductType(BillingClient.ProductType.SUBS)
            .build();

        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(product))
            .build();

        billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsList) -> {
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK
                || productDetailsList == null
                || productDetailsList.isEmpty()) {
                resolveFallback("Product not found in Play Console yet (configure SKU: " + sku + ")");
                return;
            }

            ProductDetails details = productDetailsList.get(0);
            List<ProductDetails.SubscriptionOfferDetails> offers = details.getSubscriptionOfferDetails();
            if (offers == null || offers.isEmpty()) {
                resolveFallback("No subscription offer available for " + sku);
                return;
            }

            BillingFlowParams.ProductDetailsParams flowProduct = BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(details)
                .setOfferToken(offers.get(0).getOfferToken())
                .build();

            BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(flowProduct))
                .build();

            getActivity().runOnUiThread(() -> billingClient.launchBillingFlow(getActivity(), flowParams));
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        if (pendingCall == null) return;
        PluginCall call = pendingCall;
        pendingCall = null;

        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null && !purchases.isEmpty()) {
            Purchase purchase = purchases.get(0);
            if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED && !purchase.isAcknowledged()) {
                AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                    .setPurchaseToken(purchase.getPurchaseToken())
                    .build();
                billingClient.acknowledgePurchase(ackParams, r -> {});
            }
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("provider", "google_play");
            ret.put("orderId", purchase.getOrderId());
            call.resolve(ret);
        } else if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            JSObject ret = new JSObject();
            ret.put("success", false);
            ret.put("cancelled", true);
            call.resolve(ret);
        } else {
            call.reject("Billing error: " + billingResult.getDebugMessage());
        }
    }

    private void resolveFallback(String reason) {
        if (pendingCall == null) return;
        PluginCall call = pendingCall;
        pendingCall = null;
        JSObject ret = new JSObject();
        ret.put("success", false);
        ret.put("fallbackAllowed", true);
        ret.put("reason", reason);
        call.resolve(ret);
    }
}
