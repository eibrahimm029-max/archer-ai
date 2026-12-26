package bs.suncity

import org.junit.Assert.*
import org.junit.Test

class ValidationTest {
    @Test fun releaseRequiresHttps() {
        assertFalse(allowedUrl("http://example.com", false))
        assertTrue(allowedUrl("https://example.com", false))
    }

    @Test fun rejectsShortPassword() {
        assertFalse(validInput("a@b.com", "short"))
        assertTrue(validInput("a@b.com", "long-password"))
    }
}
