package com.nchu.learningplatform.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.alipay.api.internal.util.AlipaySignature;
import com.alipay.api.response.AlipayTradeQueryResponse;
import com.nchu.learningplatform.mapper.OrderMapper;
import java.security.KeyPairGenerator;
import java.util.*;
import org.junit.jupiter.api.*;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.mybatis.spring.SqlSessionTemplate;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

class PaymentServiceTest {

    private PaymentService payments;
    private AlipaySandbox gateway;
    private JdbcTemplate db;
    private String key;

    @BeforeEach
    void setup() throws Exception {
        var ds = new DriverManagerDataSource(
            "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1"
        );
        db = new JdbcTemplate(ds);
        db.execute("CREATE TABLE course(id BIGINT PRIMARY KEY,title VARCHAR(50),price DECIMAL(10,2))");
        db.execute("INSERT INTO course VALUES(1,'Java',12.50)");
        db.execute("CREATE TABLE user_course(user_id BIGINT, course_id BIGINT, UNIQUE(user_id,course_id))");
        db.execute(
            "CREATE TABLE course_order(order_no CHAR(32) PRIMARY KEY,user_id BIGINT,course_id BIGINT," +
                "amount DECIMAL(10,2),state VARCHAR DEFAULT 'PENDING',trade_no VARCHAR UNIQUE,paid_at TIMESTAMP,UNIQUE(user_id,course_id))"
        );
        var generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        var keys = generator.generateKeyPair();
        key = Base64.getEncoder().encodeToString(keys.getPrivate().getEncoded());
        String pub = Base64.getEncoder().encodeToString(keys.getPublic().getEncoded());
        gateway = spy(new AlipaySandbox("123456", key, pub, "999", "", ""));
        var factory = new SqlSessionFactoryBean();
        factory.setDataSource(ds);
        factory.setMapperLocations(new ClassPathResource("mapper/OrderMapper.xml"));
        OrderMapper mapper = new SqlSessionTemplate(factory.getObject()).getMapper(OrderMapper.class);
        payments = new PaymentService(mapper, new TransactionTemplate(new DataSourceTransactionManager(ds)), gateway);
    }

    @Test
    void signedCheckoutAndIdempotentNotification() throws Exception {
        var order = payments.start(2, 1);
        assertTrue(order.url().startsWith(AlipaySandbox.GATEWAY + "?"));
        assertTrue(order.url().contains("sign="));
        assertEquals("12.50", order.amount().toString());
        assertEquals(order.number(), payments.start(2, 1).number());
        var fields = new HashMap<>(
            Map.of(
                "app_id",
                "123456",
                "seller_id",
                "999",
                "trade_status",
                "TRADE_SUCCESS",
                "out_trade_no",
                order.number(),
                "total_amount",
                "12.50",
                "trade_no",
                "123"
            )
        );
        sign(fields);
        fields.put("total_amount", "0.01");
        assertFalse(gateway.verify(fields));
        sign(fields);
        assertFalse(payments.notification(fields));
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM user_course", Integer.class));
        fields.put("total_amount", "12.50");
        sign(fields);
        assertTrue(payments.notification(fields));
        assertTrue(payments.notification(fields));
        assertEquals("PAID", payments.status(2, order.number()));
        assertEquals(
            1,
            db.queryForObject("SELECT COUNT(*) FROM user_course WHERE user_id=2 AND course_id=1", Integer.class)
        );
        db.update("DELETE FROM user_course");
        assertTrue(payments.notification(fields));
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM user_course", Integer.class));
        assertEquals("PAID", payments.start(2, 1).state());
    }

    private void sign(Map<String, String> fields) throws Exception {
        fields.remove("sign_type");
        fields.remove("sign");
        String content = AlipaySignature.getSignContent(fields);
        fields.put("sign", AlipaySignature.rsaSign(content, key, "UTF-8", "RSA2"));
        fields.put("sign_type", "RSA2");
    }

    @Test
    void onlyOwnerCanQueryAndOnlyConfirmedPaymentEnrolls() throws Exception {
        String number = payments.start(2, 1).number();
        assertThrows(PaymentException.class, () -> payments.status(3, number));
        AlipayTradeQueryResponse response = new AlipayTradeQueryResponse();
        response.setCode("10000");
        response.setTradeNo("456");
        response.setOutTradeNo(number);
        response.setTotalAmount("12.50");
        response.setTradeStatus("WAIT_BUYER_PAY");
        doReturn(response).when(gateway).query(number);
        assertEquals("PENDING", payments.status(2, number));
        response.setTradeStatus("TRADE_SUCCESS");
        assertEquals("PAID", payments.status(2, number));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM user_course", Integer.class));
    }
}
