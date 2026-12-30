package com.nchu.learningplatform.service;

import static com.nchu.learningplatform.service.PaymentException.Reason.*;

import com.alipay.api.AlipayApiException;
import com.nchu.learningplatform.entity.CourseOrder;
import com.nchu.learningplatform.mapper.OrderMapper;
import com.nchu.learningplatform.mapper.ProfileMapper;
import org.springframework.beans.factory.annotation.Autowired;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class PaymentService {

    private final OrderMapper orders;
    private final TransactionTemplate tx;
    private final AlipaySandbox alipay;

    private final ProfileMapper activity;

    public PaymentService(OrderMapper orders, TransactionTemplate tx, AlipaySandbox alipay) {
        this(orders, tx, alipay, null);
    }

    @Autowired
    public PaymentService(OrderMapper orders, TransactionTemplate tx, AlipaySandbox alipay, ProfileMapper activity) {
        this.activity = activity;
        this.orders = orders;
        this.tx = tx;
        this.alipay = alipay;
    }

    public record Checkout(String number, BigDecimal amount, String state, String url) {}

    public Checkout start(long userId, long courseId) throws AlipayApiException {
        var course = orders.course(courseId);
        if (course == null) throw new PaymentException(NOT_FOUND, "课程不存在。");
        BigDecimal price = (BigDecimal) course.get("price");
        if (price == null || price.signum() <= 0) throw new PaymentException(BAD_REQUEST, "这是免费课程。");
        String number = orders.number(userId, courseId);
        if (number == null) {
            requireSandbox();
            orders.create(UUID.randomUUID().toString().replace("-", ""), userId, courseId, price);
            number = orders.number(userId, courseId);
        }
        CourseOrder order = orders.find(number);
        if ("PAID".equals(order.state())) {
            // Explicitly rejoining a purchased course never requires a second payment.
            tx.executeWithoutResult(status -> enroll(order));
            return new Checkout(number, order.amount(), "PAID", null);
        }
        requireSandbox();
        if (price.compareTo(order.amount()) != 0) {
            throw new PaymentException(CONFLICT, "课程价格已变动，付款前请联系客服。");
        }
        return new Checkout(number, order.amount(), "PENDING", alipay.checkout(order, (String) course.get("title")));
    }

    private void requireSandbox() {
        if (!alipay.configured()) throw new PaymentException(SERVICE_UNAVAILABLE, "暂未配置支付宝沙箱，请联系管理员。");
    }

    public String status(long userId, String number) throws AlipayApiException {
        CourseOrder order = orders.find(number);
        if (order == null || order.userId() != userId) throw new PaymentException(NOT_FOUND, "订单不存在。");
        if ("PAID".equals(order.state())) return "PAID";
        requireSandbox();
        var response = alipay.query(number);
        if ("ACQ.TRADE_NOT_EXIST".equals(response.getSubCode())) return "PENDING";
        if (!response.isSuccess() || !number.equals(response.getOutTradeNo())) {
            throw new PaymentException(BAD_GATEWAY, "暂时无法核实支付结果，请稍后重试。");
        }
        if ("TRADE_CLOSED".equals(response.getTradeStatus())) {
            orders.close(number);
            return "CLOSED";
        }
        if (!isPaid(response.getTradeStatus())) return "PENDING";
        if (!settle(number, response.getTotalAmount(), response.getTradeNo())) {
            throw new PaymentException(CONFLICT, "支付信息与订单不符。");
        }
        return "PAID";
    }

    public boolean notification(Map<String, String> fields) throws AlipayApiException {
        if (!alipay.verify(fields)) return false;
        if (!isPaid(fields.get("trade_status"))) return true;
        return settle(fields.get("out_trade_no"), fields.get("total_amount"), fields.get("trade_no"));
    }

    private void enroll(CourseOrder order) {
        boolean newEnrollment = activity != null && !activity.enrolled(order.userId(), order.courseId());
        orders.enroll(order);
        if (newEnrollment) activity.record(order.userId(), order.courseId(), null,
            "enroll", 1, UUID.randomUUID().toString(), null);
    }

    private boolean isPaid(String status) {
        return "TRADE_SUCCESS".equals(status) || "TRADE_FINISHED".equals(status);
    }

    private boolean settle(String number, String total, String trade) {
        if (number == null || total == null || trade == null || trade.isBlank()) return false;
        // Never hold a database transaction open during a gateway call.
        return Boolean.TRUE.equals(
            tx.execute(transaction -> {
                CourseOrder order = orders.find(number);
                if (order == null || order.amount().compareTo(new BigDecimal(total)) != 0) return false;
                if ("PAID".equals(order.state())) return trade.equals(order.tradeNo());
                int changed = orders.markPaid(number, trade);
                if (changed == 1) enroll(order);
                return changed == 1 || trade.equals(orders.lockTrade(number));
            })
        );
    }
}
