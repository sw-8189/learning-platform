package com.nchu.learningplatform.service;

import com.alipay.api.*;
import com.alipay.api.domain.AlipayTradePagePayModel;
import com.alipay.api.domain.AlipayTradeQueryModel;
import com.alipay.api.internal.util.AlipaySignature;
import com.alipay.api.request.AlipayTradePagePayRequest;
import com.alipay.api.request.AlipayTradeQueryRequest;
import com.alipay.api.response.AlipayTradeQueryResponse;
import com.nchu.learningplatform.entity.CourseOrder;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Component
public class AlipaySandbox {

    static final String GATEWAY = "https://openapi-sandbox.dl.alipaydev.com/gateway.do";
    private final String appId;
    private final String publicKey;
    private final String sellerId;
    private final String notifyUrl;
    private final String returnUrl;
    private final AlipayClient client;

    public AlipaySandbox(
        @Value("${ALIPAY_APP_ID:}") String appId,
        @Value("${ALIPAY_PRIVATE_KEY:}") String privateKey,
        @Value("${ALIPAY_PUBLIC_KEY:}") String publicKey,
        @Value("${ALIPAY_SELLER_ID:}") String sellerId,
        @Value("${ALIPAY_NOTIFY_URL:}") String notifyUrl,
        @Value("${ALIPAY_RETURN_URL:}") String returnUrl
    ) throws AlipayApiException {
        this.appId = appId;
        this.publicKey = publicKey;
        this.sellerId = sellerId;
        this.notifyUrl = notifyUrl;
        this.returnUrl = returnUrl;
        if (appId.isBlank() || privateKey.isBlank() || publicKey.isBlank()) {
            client = null;
            return;
        }
        AlipayConfig config = new AlipayConfig();
        config.setServerUrl(GATEWAY);
        config.setAppId(appId);
        config.setPrivateKey(privateKey);
        config.setAlipayPublicKey(publicKey);
        config.setSignType("RSA2");
        config.setCharset("UTF-8");
        config.setFormat("json");
        config.setConnectTimeout(4000);
        config.setReadTimeout(8000);
        client = new DefaultAlipayClient(config);
    }

    public boolean configured() {
        return client != null;
    }

    public String checkout(CourseOrder order, String title) throws AlipayApiException {
        var model = new AlipayTradePagePayModel();
        model.setProductCode("FAST_INSTANT_TRADE_PAY");
        model.setOutTradeNo(order.number());
        model.setTotalAmount(order.amount().toPlainString());
        model.setSubject(title);
        var request = new AlipayTradePagePayRequest();
        request.setBizModel(model);
        if (StringUtils.hasText(notifyUrl)) request.setNotifyUrl(notifyUrl);
        if (StringUtils.hasText(returnUrl)) request.setReturnUrl(returnUrl);
        String url = client.pageExecute(request, "GET").getBody();
        if (url == null || !url.startsWith(GATEWAY + "?")) throw new AlipayApiException("Invalid checkout URL");
        return url;
    }

    public boolean verify(Map<String, String> fields) throws AlipayApiException {
        return (
            configured() &&
            appId.equals(fields.get("app_id")) &&
            (sellerId.isBlank() || sellerId.equals(fields.get("seller_id"))) &&
            "RSA2".equals(fields.get("sign_type")) &&
            AlipaySignature.rsaCheckV1(new java.util.HashMap<>(fields), publicKey, "UTF-8", "RSA2")
        );
    }

    public AlipayTradeQueryResponse query(String number) throws AlipayApiException {
        var model = new AlipayTradeQueryModel();
        model.setOutTradeNo(number);
        var request = new AlipayTradeQueryRequest();
        request.setBizModel(model);
        return client.execute(request);
    }
}
